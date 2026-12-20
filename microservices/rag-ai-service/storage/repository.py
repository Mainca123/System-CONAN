"""V1/V6/V10-compatible storage. The database is selected once, before serving traffic."""
import json
import logging
import os
import sqlite3
import ssl
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from threading import RLock
from urllib.parse import parse_qs

import pymysql

from config import defaults

log = logging.getLogger(__name__)
COLUMNS = {
    "enabled": "enabled", "apiUrl": "llm_api_url", "apiKey": "llm_api_key", "model": "llm_model",
    "temperature": "temperature", "maxTokens": "max_tokens", "systemNote": "system_note",
}


class Repository:
    def __init__(self):
        self.lock = RLock()
        self.backend = "mysql" if os.getenv("ONLINE_DB_HOST") else "sqlite"
        self.local = None
        if self.backend == "mysql":
            try:
                self.initialize()
                return
            except (pymysql.MySQLError, OSError) as exc:
                log.warning("Online DB initialization failed (%s), using SQLite", type(exc).__name__)
        self.backend = "sqlite"
        path = os.getenv("SQLITE_DB_PATH", "./data/rag_local.db")
        if path != ":memory:":
            Path(path).parent.mkdir(parents=True, exist_ok=True)
        self.local = sqlite3.connect(path, check_same_thread=False, timeout=10)
        self.local.row_factory = sqlite3.Row
        self.local.execute("PRAGMA journal_mode=WAL")
        self.initialize()

    def connect(self):
        params = parse_qs(os.getenv("ONLINE_DB_PARAMS", "sslMode=VERIFY_IDENTITY"))
        mode = params.get("sslMode", ["VERIFY_IDENTITY"])[0].upper()
        options = {"ssl_disabled": mode in {"DISABLED", "DISABLE", "FALSE"}}
        if mode not in {"DISABLED", "DISABLE", "FALSE"}:
            context = ssl.create_default_context(cafile=os.getenv("ONLINE_DB_SSL_CA") or None)
            context.check_hostname = mode == "VERIFY_IDENTITY"
            if mode in {"REQUIRED", "PREFERRED"}:
                context.verify_mode = ssl.CERT_NONE
            options["ssl"] = context
        return pymysql.connect(
            host=os.environ["ONLINE_DB_HOST"], port=int(os.getenv("ONLINE_DB_PORT", "4000")),
            user=os.environ.get("ONLINE_DB_USER", ""), password=os.getenv("ONLINE_DB_PASSWORD", ""),
            database=os.getenv("RAG_DB_NAME") or os.getenv("BOOKSHOP_DB_NAME", "conan_bookshop"),
            charset="utf8mb4", cursorclass=pymysql.cursors.DictCursor, connect_timeout=4,
            read_timeout=10, write_timeout=10, init_command="SET time_zone = '+00:00'", **options)

    @contextmanager
    def transaction(self):
        with self.lock:
            db = self.local if self.backend == "sqlite" else self.connect()
            cur = db.cursor()

            def execute(query, args=()):
                cur.execute(query if self.local else query.replace("?", "%s"), args)
                return cur

            try:
                yield execute
                db.commit()
            except BaseException:
                db.rollback()
                raise
            finally:
                cur.close()
                if db is not self.local:
                    db.close()

    def initialize(self):
        mysql = self.backend == "mysql"
        identity = "INT AUTO_INCREMENT PRIMARY KEY" if mysql else "INTEGER PRIMARY KEY AUTOINCREMENT"
        stamp = "TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP(3)" if mysql else "TIMESTAMP DEFAULT CURRENT_TIMESTAMP"
        with self.transaction() as sql:
            sql("""CREATE TABLE IF NOT EXISTS documents (id VARCHAR(100) PRIMARY KEY,
                title VARCHAR(180) NOT NULL, source VARCHAR(240) NOT NULL, body TEXT NOT NULL,
                version INT NOT NULL DEFAULT 1)""")
            sql(f"""CREATE TABLE IF NOT EXISTS ai_settings (id INT PRIMARY KEY, enabled BOOLEAN NOT NULL,
                llm_api_url VARCHAR(500) NOT NULL, llm_api_key VARCHAR(500) NOT NULL,
                llm_model VARCHAR(120) NOT NULL, temperature DOUBLE NOT NULL, max_tokens INT NOT NULL,
                system_note VARCHAR(2000) NOT NULL, updated_at {stamp})""")
            # Keep provider-specific fields out of the shared V6 row.
            sql("""CREATE TABLE IF NOT EXISTS rag_provider_settings (id INT PRIMARY KEY, provider VARCHAR(20),
                ollama_url VARCHAR(500), ollama_model VARCHAR(120))""")
            index = ", INDEX ai_chat_history_conv_idx (conversation_key, created_at)" if mysql else ""
            sql(f"""CREATE TABLE IF NOT EXISTS ai_chat_history (id {identity},
                conversation_key VARCHAR(120) NOT NULL, role VARCHAR(20) NOT NULL, content TEXT NOT NULL,
                response_json LONGTEXT, confidence_score DOUBLE NOT NULL DEFAULT 1, created_at {stamp}{index})""")
            if not mysql:
                sql("CREATE INDEX IF NOT EXISTS ai_chat_history_conv_idx ON ai_chat_history(conversation_key,created_at)")
            config = defaults()
            # Persist admin overrides only. Environment-provided credentials may rotate on restart.
            for key in ("apiUrl", "apiKey", "model"):
                config[key] = ""
            insert = "INSERT IGNORE" if mysql else "INSERT OR IGNORE"
            sql(f"{insert} INTO ai_settings(id,{','.join(COLUMNS.values())}) VALUES(1,?,?,?,?,?,?,?)",
                tuple(config[key] for key in COLUMNS))
            sql(f"{insert} INTO rag_provider_settings(id,provider,ollama_url,ollama_model) VALUES(1,?,?,?)",
                ("", "", ""))

    def settings(self):
        with self.transaction() as sql:
            row = sql("SELECT * FROM ai_settings WHERE id=1").fetchone()
            provider = sql("SELECT * FROM rag_provider_settings WHERE id=1").fetchone()
            config = {k: row[col] for k, col in COLUMNS.items()}
            environment = defaults()
            for key in ("apiUrl", "apiKey", "model"):
                config[key] = config[key] or environment[key]
            for key, column in (("provider", "provider"), ("ollamaUrl", "ollama_url"), ("ollamaModel", "ollama_model")):
                config[key] = provider[column] or environment[key]
            return dict(config, enabled=bool(config["enabled"]))

    def update_settings(self, values):
        with self.transaction() as sql:
            for key, value in values.items():
                if key in COLUMNS and (key != "apiKey" or value):
                    sql(f"UPDATE ai_settings SET {COLUMNS[key]}=?, updated_at=CURRENT_TIMESTAMP WHERE id=1", (value,))
                elif key in ("provider", "ollamaUrl", "ollamaModel"):
                    col = {"provider": "provider", "ollamaUrl": "ollama_url", "ollamaModel": "ollama_model"}[key]
                    sql(f"UPDATE rag_provider_settings SET {col}=? WHERE id=1", (value,))

    def documents(self):
        with self.transaction() as sql:
            return [dict(r) for r in sql("SELECT id,title,source,body,version FROM documents ORDER BY id").fetchall()]

    def change_doc(self, key, doc, new, index):
        with self.transaction() as sql:
            if doc is None:
                if not sql("DELETE FROM documents WHERE id=?", (key,)).rowcount:
                    return False
                index.knowledge.delete([key])
                return True
            if new:
                sql("INSERT INTO documents(id,title,source,body) VALUES(?,?,?,?)", (key, doc.title, doc.source, doc.body))
            elif not sql("UPDATE documents SET title=?,source=?,body=?,version=version+1 WHERE id=?",
                         (doc.title, doc.source, doc.body, key)).rowcount:
                return False
            row = sql("SELECT id,title,source,body,version FROM documents WHERE id=?", (key,)).fetchone()
            index.index_docs([dict(row)])
            return True

    def record(self, key, question, response):
        with self.transaction() as sql:
            insert = "INSERT INTO ai_chat_history(conversation_key,role,content,response_json,confidence_score) VALUES(?,?,?,?,?)"
            sql(insert, (key, "user", question, None, 1))
            sql(insert, (key, "assistant", response["answer"], json.dumps(response, ensure_ascii=False),
                         response["confidenceScore"]))

    def history(self, key):
        with self.transaction() as sql:
            rows = sql("""SELECT id,role,content,response_json,created_at FROM ai_chat_history
                WHERE conversation_key=? ORDER BY id DESC LIMIT 100""", (key,)).fetchall()
        items = []
        for row in reversed(rows):
            try:
                meta = json.loads(row["response_json"] or "{}")
            except ValueError:
                meta = {}
            if not isinstance(meta, dict):
                meta = {}
            created = datetime.fromisoformat(str(row["created_at"])).replace(tzinfo=timezone.utc)
            items.append(dict(id=row["id"], role=row["role"], content=row["content"], message=row["content"],
                              sources=meta.get("sources", []), actions=meta.get("actions", []),
                              mode=meta.get("mode"), createdAt=created.isoformat()))
        return items

    def clear(self, key):
        with self.transaction() as sql:
            sql("DELETE FROM ai_chat_history WHERE conversation_key=?", (key,))

    def close(self):
        if self.local:
            self.local.close()
