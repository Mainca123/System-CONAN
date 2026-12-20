"""One persistent collection per embedding space. Never compare vectors from different models."""
import hashlib
import json
import logging
import math
import os
import re
from collections import Counter
from functools import lru_cache
from itertools import batched
from threading import RLock

import httpx

from config import ROOT, flag
from models import Book
from rag.query_parser import fold

log = logging.getLogger(__name__)


def features_for(text):
    words = re.findall(r"[a-z0-9]+", fold(text))
    features = Counter()
    for word in words:
        features["w:" + word] += 3
        padded = "^" + word + "$"
        for n in (3, 4):
            features.update("c:" + padded[i:i+n] for i in range(len(padded) - n + 1))
    features.update("b:" + a + " " + b for a, b in zip(words, words[1:]))
    return features


@lru_cache(maxsize=1)
def reference_frequencies():
    # Fixed reference corpus keeps incremental upserts comparable with persisted vectors.
    books = json.loads((ROOT / "seed_conan_books.json").read_text("utf-8"))
    texts = [Book.model_validate(book).text for book in books]
    texts.extend(["Gợi ý cho mình một cuốn truyện ở nhà sách", "Tìm truyện giá bao nhiêu còn hàng không",
                  "Chính sách của nhà sách giao hàng và đổi trả"])
    frequencies = Counter()
    for text in texts:
        frequencies.update(features_for(text).keys())
    return len(texts), frequencies


def local_embedding(text):
    count_docs, frequencies = reference_frequencies()
    vector = [0.0] * 768
    for feature, count in features_for(text).items():
        h = int.from_bytes(hashlib.blake2s(feature.encode(), digest_size=4).digest())
        idf = 1 + math.log((count_docs + 1) / (frequencies[feature] + 1))
        weight = (1 + math.log(count)) * idf
        vector[h % len(vector)] += weight if h & (1 << 31) else -weight
    length = math.sqrt(sum(x*x for x in vector)) or 1
    return [x / length for x in vector]


class Embeddings:
    def __init__(self, http):
        self.http = http
        self.provider = os.getenv("EMBEDDING_PROVIDER", "openai").lower()
        self.key = os.getenv("EMBEDDING_API_KEY") or os.getenv(
            "GEMINI_API_KEY" if self.provider == "gemini" else "LLM_API_KEY", "")
        self.url = os.getenv("EMBEDDING_API_URL") or {
            "ollama": os.getenv("OLLAMA_URL") or "http://ollama:11434",
            "gemini": "https://generativelanguage.googleapis.com/v1beta",
            "openai": os.getenv("LLM_API_URL") or "https://api.openai.com/v1",
        }[self.provider]
        self.url = self.url.rstrip("/").removesuffix("/chat/completions")
        self.model = os.getenv("EMBEDDING_MODEL") or {
            "openai": "text-embedding-3-small", "gemini": "gemini-embedding-001",
            "ollama": "nomic-embed-text"}[self.provider]
        self.local = flag("MOCK_EMBEDDINGS", not self.key and self.provider != "ollama")
        if self.local:
            corpus_id = hashlib.sha256((ROOT / "seed_conan_books.json").read_bytes()).hexdigest()[:12]
            self.space = "vi-tfidf-v1-" + corpus_id
        else:
            self.space = hashlib.sha256(f"{self.provider}|{self.model}|{self.url}".encode()).hexdigest()[:16]

    def encode(self, texts):
        if self.local:
            return [local_embedding(t) for t in texts]
        if self.provider == "gemini":
            model = "models/" + self.model.removeprefix("models/")
            url = f"{self.url}/{model}:batchEmbedContents"
            payload = {"requests": [{"model": model, "content": {"parts": [{"text": t}]}} for t in texts]}
            headers = {"x-goog-api-key": self.key}
        elif self.provider == "ollama":
            url, payload, headers = self.url + "/api/embed", {"model": self.model, "input": texts}, {}
        else:
            url = self.url if self.url.endswith("/embeddings") else self.url + "/embeddings"
            payload = {"model": self.model, "input": texts}
            headers = {"Authorization": "Bearer " + self.key} if self.key else {}
        result = self.http.post(url, json=payload, headers=headers)
        result.raise_for_status()
        data = result.json()
        if self.provider == "openai":
            vectors = [r["embedding"] for r in sorted(data["data"], key=lambda r: r["index"])]
        elif self.provider == "gemini":
            vectors = [r["values"] for r in data["embeddings"]]
        else:
            vectors = data["embeddings"]
        if len(vectors) != len(texts) or not vectors or not vectors[0]:
            raise ValueError("Incomplete embedding response")
        normalized = []
        for vector in vectors:
            norm = math.sqrt(sum(x*x for x in vector))
            if not math.isfinite(norm) or not norm or len(vector) != len(vectors[0]):
                raise ValueError("Invalid embedding vector")
            normalized.append([x / norm for x in vector])
        return normalized


class Collection:
    def __init__(self, embeddings, collection):
        self.embeddings = embeddings
        self.collection = collection
        self.data = {}
        self.vectors = {}
        if collection is not None:
            offset = 0
            while True:
                batch = collection.get(include=["metadatas"], limit=500, offset=offset)
                for key, meta in zip(batch["ids"], batch["metadatas"]):
                    self.data[key] = json.loads(meta["payload"])
                offset += len(batch["ids"])
                if len(batch["ids"]) < 500:
                    break

    def upsert(self, entries):
        for batch in batched(entries, 64):
            ids, texts, payloads = map(list, zip(*batch))
            vectors = self.embeddings.encode(texts)
            if self.collection is not None:
                metas = [{"key": k, "payload": json.dumps(v, ensure_ascii=False)} for k, v in zip(ids, payloads)]
                self.collection.upsert(ids=ids, documents=texts, embeddings=vectors, metadatas=metas)
            else:
                self.vectors.update(zip(ids, vectors))
            self.data.update(zip(ids, payloads))

    def delete(self, ids):
        for batch in batched(ids, 500):
            if self.collection is not None:
                self.collection.delete(ids=list(batch))
            for key in batch:
                self.data.pop(key, None)
                self.vectors.pop(key, None)

    def search(self, query, ids, limit=40):
        if not ids:
            return []
        vector, = self.embeddings.encode([query])
        hits = []
        if self.collection is None:
            for key in ids:
                similarity = sum(x*y for x, y in zip(vector, self.vectors[key], strict=True))
                hits.append((key, similarity))
        else:
            for batch in batched(ids, 400):
                result = self.collection.query(query_embeddings=[vector], n_results=min(limit, len(batch)),
                                               where={"key": {"$in": list(batch)}}, include=["distances"])
                hits.extend((k, 1 - d) for k, d in zip(result["ids"][0], result["distances"][0]))
        return sorted(hits, key=lambda hit: (-hit[1], hit[0]))[:limit]


class VectorStore:
    def __init__(self, http: httpx.Client):
        self.lock = RLock()
        embeddings = Embeddings(http)
        self.local = embeddings.local
        self.client = None
        try:
            import chromadb
        except ModuleNotFoundError as err:
            if err.name != "chromadb":
                raise
            log.warning("ChromaDB unavailable, using an in-memory vector index")
        else:
            self.client = chromadb.PersistentClient(path=os.getenv("CHROMA_DB_PATH", "./data/chroma"))

        def collection(name):
            handle = None if self.client is None else self.client.get_or_create_collection(
                name + "-" + embeddings.space, metadata={"hnsw:space": "cosine"}, embedding_function=None)
            return Collection(embeddings, handle)

        self.books = collection("books")
        self.knowledge = collection("knowledge")
        self.catalog = {key: Book.model_validate(row) for key, row in self.books.data.items()}

    def sync(self, books, replace=False):
        with self.lock:
            latest = {str(book.id): book for book in books}
            current = {key: book for key, book in latest.items() if book.active}
            deleted = (self.catalog.keys() if replace else latest.keys()) - current.keys()
            try:
                self.books.upsert((k, b.text, b.model_dump()) for k, b in current.items()
                                  if b != self.catalog.get(k))
                self.books.delete(deleted)
            finally:
                # A failed remote batch may follow a committed batch. Reflect all committed rows.
                for key in current.keys() | deleted:
                    if key in self.books.data:
                        self.catalog[key] = Book.model_validate(self.books.data[key])
                    else:
                        self.catalog.pop(key, None)

    def remove(self, book_id):
        with self.lock:
            key = str(book_id)
            self.books.delete([key])
            self.catalog.pop(key, None)

    def index_docs(self, docs, replace=False):
        with self.lock:
            wanted = {d["id"]: d for d in docs}
            self.knowledge.upsert((k, d["title"] + "\n" + d["body"], d) for k, d in wanted.items()
                                  if d != self.knowledge.data.get(k))
            if replace:
                self.knowledge.delete(set(self.knowledge.data) - wanted.keys())
