import hmac
import os
import re
from contextlib import asynccontextmanager
from time import perf_counter
from uuid import uuid4

import httpx
from fastapi import Depends, FastAPI, HTTPException, Request, Response
from pydantic import AliasChoices, BaseModel, Field, PositiveInt

from config import flag
from integrations import Services, business_answer
from messaging.rabbitmq_consumer import RabbitConsumer
from models import Book, Document, Question, SettingsUpdate
from observability import CONTENT_TYPE, Metrics
from rag.generator import llm_configured
from rag.pipeline import run
from rag.query_parser import fold
from rag.vector_store import VectorStore
from storage.repository import Repository


def is_greeting(question):
    text = " ".join(re.findall(r"\w+", fold(question)))
    greeting = r"(?:(?:xin )?chao|hi|hello|alo)(?: ban| conan| tro ly)?"
    help_query = (r"(?:(?:ban|conan|tro ly) )?(?:co the )?(?:giup|ho tro|lam)"
                  r"(?: minh| toi)?(?: duoc)?(?: nhung)? gi")
    return bool(re.fullmatch(rf"{greeting}|(?:{greeting} )?{help_query}|tro giup|huong dan su dung|help", text))


def trusted(request):
    token = request.headers.get("X-Internal-Auth", "").encode()
    return bool(token) and hmac.compare_digest(token, request.app.state.secret.encode())


def admin(request: Request):
    if not (trusted(request) and request.headers.get("X-User-Id", "").strip()
            and request.headers.get("X-User-Role") == "admin"):
        raise HTTPException(403, "Cần quyền quản trị.")


def conversation(request):
    user = request.headers.get("X-User-Id", "").strip()
    verified = trusted(request)
    if verified and user and len(user) <= 115:
        return "USER:" + user
    ip = request.client.host if request.client else "local"
    if verified:
        # Nginx appends the actual peer at the right edge of X-Forwarded-For.
        ip = request.headers.get("X-Forwarded-For", ip).split(",")[-1].strip()
    return "CLIENT:" + ip[:110]


class Bulk(BaseModel):
    products: list[Book] = Field(max_length=10000, validation_alias=AliasChoices("products", "books"))


def create_app(transport=None):
    metrics = Metrics()

    @asynccontextmanager
    async def lifespan(app):
        state = app.state
        state.secret = os.getenv("INTERNAL_SERVICE_SECRET", "conan-internal-dev-secret")
        if not state.secret:
            raise RuntimeError("INTERNAL_SERVICE_SECRET must be nonempty")
        state.repo = Repository()
        try:
            with httpx.Client(transport=transport, timeout=10) as state.http:
                state.store = VectorStore(state.http)
                state.services = Services(state.http, state.store, metrics, state.secret)
                state.store.index_docs(state.repo.documents(), replace=True)
                if flag("AUTO_SYNC_ON_STARTUP", True):
                    state.services.refresh("startup", startup=True)
                metrics.books(len(state.store.catalog))
                state.rabbit = RabbitConsumer(state.services)
                state.rabbit.start()
                try:
                    yield
                finally:
                    state.rabbit.stop()
                    state.services.stop()
        finally:
            state.repo.close()

    app = FastAPI(title="Trợ lý Nhà sách Conan", lifespan=lifespan)
    state = app.state

    @app.middleware("http")
    async def measure(request, call_next):
        start = perf_counter()
        status = 500
        try:
            result = await call_next(request)
            status = result.status_code
            return result
        finally:
            route = request.scope.get("route")
            method = request.method if request.method in {"GET", "POST", "PUT", "DELETE", "PATCH", "HEAD", "OPTIONS"} else "OTHER"
            metrics.request(method, getattr(route, "path", "unmatched"), status, perf_counter() - start)

    @app.get("/health")
    def health():
        with state.store.lock:
            collection = state.store.books.collection
            count = len(state.store.catalog) if collection is None else collection.count()
            return dict(status="ok", chromaBookCount=count, dbBackend=state.repo.backend,
                        vectorBackend="chroma" if state.store.client is not None else "memory",
                        rabbitmq=state.rabbit.status)

    @app.get("/metrics")
    def exposition():
        return Response(metrics.render(), headers={"Content-Type": CONTENT_TYPE})

    @app.get("/api/rag/status")
    def rag_status(response: Response):
        config = state.repo.settings()
        response.headers["Cache-Control"] = "no-store"
        with state.store.lock:
            return dict(status="ok" if config["enabled"] else "disabled",
                        vectorBackend="chroma" if state.store.client is not None else "memory",
                        indexedBooks=len(state.store.catalog), knowledgeDocs=len(state.store.knowledge.data),
                        llmProvider=config["provider"], llmConfigured=llm_configured(config),
                        rabbitmq=state.rabbit.status, dbBackend=state.repo.backend)

    def reply(payload, history):
        settings = state.repo.settings()
        if not settings["enabled"]:
            return dict(answer="Trợ lý AI đang tạm bảo trì.", sources=[], mode="rag-mock", actions=[],
                        recommendedProducts=[], confidenceScore=0.0)
        if is_greeting(payload.question):
            return dict(answer="Chào bạn! Mình là trợ lý AI của Nhà sách Conan. Mình có thể tìm truyện theo "
                        "nhân vật hoặc ngân sách, so sánh các tập, tra giá, kiểm tra tồn kho và khuyến mãi, "
                        "hoặc tra chính sách giao hàng, đổi trả.\nBạn thử hỏi “Có tập nào về Haibara dưới 150k?” nhé!",
                        sources=[], mode="rag-mock", actions=[], recommendedProducts=[], confidenceScore=1.0)
        return run(state.store, payload, settings, state.http, metrics, history)

    @app.post("/api/chat")
    def chat(payload: Question):
        # The Java adapter owns its conversation and supplies its own turns.
        return reply(payload, [turn.model_dump() for turn in payload.history])

    @app.post("/api/assistant/ask")
    def ask(request: Request, payload: Question):
        key = conversation(request)
        history = [turn.model_dump() for turn in payload.history] or state.repo.history(key)
        result = reply(payload, history)
        state.repo.record(key, payload.question, result)
        return result

    @app.get("/api/assistant/history")
    def history(request: Request):
        return state.repo.history(conversation(request))

    @app.delete("/api/assistant/history", status_code=204)
    def clear(request: Request):
        state.repo.clear(conversation(request))
        return Response(status_code=204)

    guard = [Depends(admin)]

    @app.get("/api/assistant/settings", dependencies=guard)
    def settings():
        config = state.repo.settings()
        has_key = bool(config.pop("apiKey"))
        return dict(config, hasApiKey=has_key, ragEnabled=config["enabled"], llmApiUrl=config["apiUrl"],
                    llmModel=config["model"], chromaDocsCount=len(state.store.knowledge.data))

    @app.put("/api/assistant/settings", dependencies=guard)
    def change_settings(payload: SettingsUpdate):
        state.repo.update_settings(payload.model_dump(exclude_unset=True))
        return settings()

    @app.get("/api/assistant/documents", dependencies=guard)
    def documents():
        return [dict(doc, content=doc["body"]) for doc in state.repo.documents()]

    def change_doc(key, payload, new=False):
        if not key.startswith("doc-"):
            raise HTTPException(409, "Sửa sách trong danh mục.")
        # Keep search readers out until SQL and the derived index agree.
        with state.store.lock:
            try:
                found = state.repo.change_doc(key, payload, new, state.store)
            except Exception:
                state.store.index_docs(state.repo.documents(), replace=True)
                raise
            if not found:
                raise HTTPException(404, "Không tìm thấy tài liệu.")

    @app.post("/api/assistant/documents", dependencies=guard)
    def create_doc(payload: Document):
        key = "doc-" + uuid4().hex
        change_doc(key, payload, new=True)
        return {"id": key}

    @app.put("/api/assistant/documents/{id}", dependencies=guard, status_code=204)
    def edit_doc(id: str, payload: Document):
        change_doc(id, payload)
        return Response(status_code=204)

    @app.delete("/api/assistant/documents/{id}", dependencies=guard, status_code=204)
    def remove_doc(id: str):
        change_doc(id, None)
        return Response(status_code=204)

    @app.post("/api/admin/assistant/ask", dependencies=guard)
    def business(payload: Question):
        return business_answer(state.services, payload.question)

    @app.post("/api/sync-product")
    def sync(payload: Book):
        state.services.sync([payload], "direct_upsert")
        return {"bookId": payload.id, "ok": True}

    @app.post("/api/sync-product/bulk")
    def bulk(payload: list[Book] | Bulk):
        books = payload if isinstance(payload, list) else payload.products
        state.services.sync(books, "bulk")
        return {"count": len(books), "ok": True}

    @app.delete("/api/sync-product/{book_id}")
    def delete(book_id: PositiveInt):
        state.services.delete(book_id, "direct_delete")
        return {"bookId": book_id, "ok": True}

    @app.post("/api/rag/reindex")
    def reindex():
        try:
            state.services.refresh("reindex")
        except (httpx.HTTPError, ValueError) as exc:
            raise HTTPException(503, "Chưa thể đồng bộ danh mục.") from exc
        return {"indexed": len(state.store.catalog), "ok": True}

    return app


app = create_app()
