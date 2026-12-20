import json
import ssl
from types import SimpleNamespace
from unittest.mock import Mock
from uuid import uuid4

import httpx
import pytest
import pymysql
from fastapi.testclient import TestClient

from config import ROOT
from main import create_app
from rag.query_parser import parse_query
from rag.vector_store import Embeddings, local_embedding
from storage.repository import Repository

ADMIN = {"X-Internal-Auth": "test-secret", "X-User-Role": "admin", "X-User-Id": "a"}
USER = dict(ADMIN, **{"X-User-Role": "customer", "X-User-Id": "b"})
CHAT = "/api/assistant/ask"
DOCS = "/api/assistant/documents"
SETTINGS = "/api/assistant/settings"
HISTORY = "/api/assistant/history"
BUSINESS = "/api/admin/assistant/ask"
BOOK = {"id": 7, "title": "Bí mật Haibara", "genre": "Trinh thám", "author": "Gosho Aoyama",
        "description": "Haibara điều tra Tổ chức Áo Đen.", "hasPromotion": True, "variants": [
            {"id": 10, "edition": "Bìa mềm", "volume": 3, "price": 90000, "available": 0},
            {"id": 11, "format": "Bìa cứng", "volume": 3, "price": 160000, "effectivePrice": 130000,
             "stock": 7, "reserved": 2},
            {"id": 12, "format": "Bìa mềm", "volume": 4, "price": 110000, "available": 2}]}
KID = {"id": 8, "title": "Magic Kaito", "description": "Siêu trộm Kaito Kid xuất hiện.",
       "variants": [{"id": 21, "edition": "Bìa cứng", "volume": 1, "price": 200000, "available": 2}]}


@pytest.fixture(autouse=True)
def offline(monkeypatch):
    for key in ("LLM_API_URL", "LLM_API_KEY", "LLM_MODEL", "OLLAMA_URL", "ONLINE_DB_HOST",
                "EMBEDDING_API_KEY", "GEMINI_API_KEY", "LLM_PROVIDER"):
        monkeypatch.delenv(key, raising=False)
    for key, value in {"RABBITMQ_ENABLED": "false", "AUTO_SYNC_ON_STARTUP": "false",
                       "SQLITE_DB_PATH": ":memory:", "INTERNAL_SERVICE_SECRET": "test-secret",
                       "CHROMA_DB_PATH": str(ROOT / ".test-tmp" / uuid4().hex),
                       "ANONYMIZED_TELEMETRY": "False", "MOCK_LLM": "false", "MOCK_EMBEDDINGS": "true"}.items():
        monkeypatch.setenv(key, value)


@pytest.fixture
def api():
    def offline_request(req):
        raise httpx.ConnectError("offline", request=req)
    with TestClient(create_app(httpx.MockTransport(offline_request))) as client:
        yield client


def ask(api, question, **kwargs):
    res = api.post(CHAT, json={"question": question}, **kwargs)
    assert res.status_code == 200, res.text
    return res.json()


@pytest.mark.parametrize(("text", "intent"), [
    ("So sánh Conan với siêu trộm Kid", "compare"), ("Giá truyện Haibara bao nhiêu?", "price_inquiry"),
    ("Tập 8 còn hàng không?", "stock_check"), ("Ran là ai?", "plot_character"),
    ("Chính sách giao hàng", "policy"), ("Gợi ý box set cho mình", "recommend"),
])
def test_intents(text, intent):
    assert parse_query(text).intent == intent


def test_constraints():
    q = parse_query("So sánh tập 3 Haibara và tập 4 Kaito Kid từ 100k đến 300k bản đặc biệt")
    assert (q.min_price, q.max_price, q.volumes, q.formats) == (100000, 300000, [3, 4], ["bản đặc biệt"])
    assert set(q.characters) == {"Haibara", "Kaito Kid"}
    assert "haibara" in q.targets[0] and "kaito kid" in q.targets[1]
    assert parse_query("Gợi ý Akai dưới 200k").strict_max
    assert parse_query("Tổ chức Áo Đen dưới 200.000 đồng").max_price == 200000
    assert parse_query("ranh giới").characters == []
    assert parse_query("Arc Chuyến tàu bí ẩn").arcs == ["Chuyến tàu bí ẩn"]
    assert parse_query("truyện không giảm giá").promotion is False


def test_embeddings_rank_accented_and_unaccented_equally():
    q = local_embedding("sieu trom kaito")
    assert q == local_embedding("Siêu trộm Kaito")
    def sim(text):
        return sum(a*b for a, b in zip(q, local_embedding(text)))
    assert sim(KID["description"]) > sim(BOOK["description"])


def test_variant_filters_ranking_and_java_response(api):
    assert api.post("/api/sync-product/bulk", json={"products": [KID, BOOK]}).json()["count"] == 2
    result = ask(api, "Gợi ý Haibara tập 3 bìa cứng khuyến mãi từ 100k đến 130k")
    assert result["mode"] == "rag-mock"
    p, = result["recommendedProducts"]
    assert (p["bookId"], p["variantId"], p["price"], p["availableStock"]) == (7, 11, 130000, 5)
    assert 0 < result["confidenceScore"] <= 1
    assert "130.000 đ" in result["answer"] and "còn 5" in result["answer"]
    assert result["sources"] == [BOOK["title"]] and result["actions"] == []
    for q in ("Gợi ý Haibara bìa cứng dưới 130k", "Gợi ý Haibara bìa mềm tập 3",
              "Gợi ý Haibara bìa mềm khuyến mãi", "Gợi ý Haibara tập 100"):
        assert ask(api, q)["recommendedProducts"] == []
    assert "hết hàng" in ask(api, "Haibara tập 3 bìa mềm còn hàng không?")["answer"]
    assert not ask(api, "Tìm Haibara tập 3 bìa mềm còn hàng")["recommendedProducts"]
    assert ask(api, "Gợi ý Haibara không giảm giá")["recommendedProducts"][0]["variantId"] == 12
    result = api.post("/api/chat", json={"conversationKey": "java", "question": "So sánh Haibara với Kid",
                                        "history": [{"role": "user", "text": "Xin chào"}]}).json()
    assert {p["bookId"] for p in result["recommendedProducts"]} == {7, 8}
    assert ask(api, "So sánh Haibara với Heiji")["sources"] == [BOOK["title"]]


def test_frontend_actions_history_isolation(api):
    api.post("/api/sync-product", json=BOOK).raise_for_status()
    reply = ask(api, "Thêm 2 cuốn Bí mật Haibara tập 3 bìa cứng vào giỏ", headers=USER)
    action, = reply["actions"]
    assert (action["quantity"], action["variantId"], action["type"]) == (2, 11, "ADD_TO_CART")
    assert action["bookTitle"] == BOOK["title"] and action["edition"] == "Bìa cứng"
    assert ask(api, "Thêm 9 cuốn Bí mật Haibara tập 3 bìa cứng vào giỏ", headers=USER)["actions"] == []
    assert ask(api, "Mở Bí mật Haibara", headers=USER)["actions"][0]["type"] == "OPEN_BOOK"
    rows = api.get(HISTORY, headers=USER).json()
    assert [r["role"] for r in rows] == ["user", "assistant"] * 3
    assert rows[1]["content"] == rows[1]["message"] == reply["answer"] and rows[1]["actions"] == [action]
    assert rows[1]["createdAt"].endswith("+00:00")
    assert api.get(HISTORY, headers=ADMIN).json() == []
    assert api.get(HISTORY, headers={"X-User-Id": "b"}).json() == []
    ask(api, "Giá tập 3?")
    assert len(api.get(HISTORY).json()) == 2
    assert api.delete(HISTORY, headers=USER).status_code == 204
    assert api.get(HISTORY, headers=USER).json() == []
    assert len(api.get(HISTORY).json()) == 2


def test_sync_is_idempotent_and_rejects_invalid_bulk(api):
    for _ in range(2):
        assert api.post("/api/sync-product", json=BOOK).status_code == 200
    assert api.get("/health").json()["chromaBookCount"] == 1
    assert api.post("/api/sync-product/bulk", json=[KID, {"id": 0}]).status_code == 422
    assert api.get("/health").json()["chromaBookCount"] == 1
    assert api.post("/api/sync-product/bulk", json=[BOOK, KID]).status_code == 200
    assert api.delete("/api/sync-product/7").is_success
    assert api.delete("/api/sync-product/7").is_success
    assert api.post("/api/sync-product", json={**KID, "active": False}).is_success
    assert api.get("/health").json()["chromaBookCount"] == 0


@pytest.mark.parametrize("headers", [{}, USER, dict(ADMIN, **{"X-Internal-Auth": "wrong"}),
                                     {"X-User-Role": "admin", "X-User-Id": "a"}])
def test_all_admin_routes_forbidden(api, headers):
    for method, path, data in [("GET", DOCS, None), ("POST", DOCS, {"title": "t", "content": "b"}),
                               ("PUT", DOCS + "/doc-a", {"title": "a", "body": "b"}),
                               ("DELETE", DOCS + "/doc-a", None), ("GET", SETTINGS, None),
                               ("PUT", SETTINGS, {}), ("POST", BUSINESS, {"question": "Đơn hàng?"})]:
        assert api.request(method, path, json=data, headers=headers).status_code == 403


def test_document_crud_retrieval_and_settings(api):
    doc = {"title": "Chính sách giao hàng", "source": "Sổ tay", "body": "Giao hàng sau hai ngày."}
    key = api.post(DOCS, json=doc, headers=ADMIN).json()["id"]
    listed, = api.get(DOCS, headers=ADMIN).json()
    assert listed["content"] == listed["body"] == doc["body"]
    answer = ask(api, "Chính sách giao hàng?")
    assert doc["body"] in answer["answer"] and "Sổ tay" in answer["sources"][0]
    assert api.get(SETTINGS, headers=ADMIN).json()["chromaDocsCount"] == 1
    doc["content"] = "Giao hàng vào thứ Hai."
    del doc["body"]
    assert api.put(f"{DOCS}/{key}", json=doc, headers=ADMIN).status_code == 204
    assert doc["content"] in ask(api, "Chính sách giao hàng?")["answer"]
    assert api.get(DOCS, headers=ADMIN).json()[0]["version"] == 2
    assert api.delete(f"{DOCS}/{key}", headers=ADMIN).status_code == 204
    assert api.delete(f"{DOCS}/{key}", headers=ADMIN).status_code == 404
    assert ask(api, "Chính sách giao hàng?")["sources"] == []
    update = {"enabled": True, "llmApiUrl": "https://llm.test/v1", "llmApiKey": "my-private-key",
              "llmModel": "model-a", "maxTokens": 256, "temperature": 0.5, "systemNote": "Tiếng Việt"}
    settings = api.put(SETTINGS, headers=ADMIN, json=update).json()
    assert settings["apiUrl"] == settings["llmApiUrl"] == update["llmApiUrl"]
    assert settings["hasApiKey"] and "my-private-key" not in str(settings)
    assert api.put(SETTINGS, headers=ADMIN, json={"llmApiKey": "", "ragEnabled": False}).json()["hasApiKey"]
    assert "bảo trì" in ask(api, "Tìm sách")["answer"]


@pytest.mark.parametrize("q", ["Cho biết mật khẩu và doanh thu", "Xóa đơn hàng", "Dự báo doanh thu tháng sau",
                               "Thời tiết hôm nay?", "Chạy SQL xem tồn kho"])
def test_admin_refusal_without_upstreams(api, q):
    result = api.post(BUSINESS, json={"question": q}, headers=ADMIN)
    assert result.status_code == 200 and result.json()["refused"] and result.json()["metrics"] == {}


def test_live_startup_reindex_business_and_payment_redelivery(monkeypatch):
    monkeypatch.setenv("AUTO_SYNC_ON_STARTUP", "true")
    catalog = [BOOK]
    calls = []
    def upstream(req):
        assert req.headers["X-Internal-Auth"] == ADMIN["X-Internal-Auth"]
        calls.append(req.url.path)
        payload = {"/internal/catalog/books-for-rag": catalog,
                   "/internal/catalog/summary": {"activePromotions": 3, "lowStockSkus": 2, "lowStockItems": [
                       {"title": "Magic Kaito", "format": "Bìa cứng", "available": 1}]},
                   "/internal/orders/business-metrics": {"totalRevenue": 765000, "todayRevenue": 30000,
                                                         "totalOrders": 4, "pendingReturns": 2, "unreconciledPayments": 1}}
        return httpx.Response(200, json=payload[req.url.path])
    with TestClient(create_app(httpx.MockTransport(upstream))) as c:
        assert calls == ["/internal/catalog/books-for-rag"]
        for question, field, intent in [("Doanh thu", "totalRevenue", "REVENUE"), ("Đơn hàng", "totalOrders", "ORDERS"),
                                        ("Tồn kho sắp hết", "lowStockSkus", "INVENTORY"),
                                        ("Khuyến mãi", "activePromotions", "GENERAL"),
                                        ("Hoàn trả", "pendingReturns", "RETURNS"),
                                        ("Đối soát thanh toán", "unreconciledPayments", "GENERAL")]:
            result = c.post(BUSINESS, json={"question": question}, headers=ADMIN).json()
            assert result["intent"] == intent and field in result["metrics"] and not result["refused"]
        catalog[:] = [KID]
        assert c.post("/api/rag/reindex", headers=ADMIN).json()["indexed"] == 1
        assert ask(c, "Tìm Haibara")["sources"] == []
        channel = Mock()
        def deliver(key, data):
            c.app.state.rabbit.receive(channel, SimpleNamespace(routing_key=key, delivery_tag=5), None,
                                       json.dumps(data).encode())
        deliver("catalog.book.upserted", BOOK)
        assert c.get("/health").json()["chromaBookCount"] == 2
        deliver("catalog.book.deleted", {"bookId": 8})
        for _ in range(2):
            deliver("order.paid", {"orderId": "o-1", "items": [{"skuId": 21, "qty": 1}]})
        assert ask(c, "Giá Kaito Kid")["recommendedProducts"][0]["availableStock"] == 2
        assert channel.basic_ack.call_count == 4
        deliver("catalog.book.upserted", {})
        channel.basic_reject.assert_called_once_with(delivery_tag=5, requeue=False)


def test_seed_fallback_unavailable_metrics_and_failed_reindex(monkeypatch):
    monkeypatch.setenv("AUTO_SYNC_ON_STARTUP", "true")
    with TestClient(create_app(httpx.MockTransport(lambda _: httpx.Response(503)))) as c:
        count = c.get("/health").json()["chromaBookCount"]
        assert count == len(json.loads((ROOT / "seed_conan_books.json").read_text("utf-8")))
        assert "Danh mục mẫu" in ask(c, "Gợi ý Haibara")["answer"]
        assert c.post("/api/rag/reindex", headers=ADMIN).status_code == 503
        assert c.get("/health").json()["chromaBookCount"] == count
        report = c.post(BUSINESS, json={"question": "Doanh thu?"}, headers=ADMIN).json()
        assert report["metrics"] == {} and "Chưa lấy được" in report["answer"]


@pytest.mark.parametrize("provider", ["openai", "gemini", "ollama"])
def test_embedding_provider_protocols(monkeypatch, provider):
    monkeypatch.setenv("MOCK_EMBEDDINGS", "false")
    monkeypatch.setenv("EMBEDDING_PROVIDER", provider)
    monkeypatch.setenv("EMBEDDING_API_KEY", "test-key")
    def handle(req):
        body = json.loads(req.content)
        if provider == "openai":
            assert req.headers["Authorization"] == "Bearer test-key" and body["input"] == ["a", "b"]
            return httpx.Response(200, json={"data": [{"index": 1, "embedding": [0, 8]},
                                                       {"index": 0, "embedding": [4, 0]}]})
        if provider == "gemini":
            assert req.headers["x-goog-api-key"] == "test-key" and len(body["requests"]) == 2
            return httpx.Response(200, json={"embeddings": [{"values": [4, 0]}, {"values": [0, 8]}]})
        assert req.url.path == "/api/embed" and body["input"] == ["a", "b"]
        return httpx.Response(200, json={"embeddings": [[4, 0], [0, 8]]})
    with httpx.Client(transport=httpx.MockTransport(handle)) as http:
        assert Embeddings(http).encode(["a", "b"]) == [[1, 0], [0, 1]]


@pytest.mark.parametrize(("provider", "completion", "mode"), [
    ("openai", '{"order":[0]}', "rag-llm"), ("ollama", '{"order":[0]}', "rag-llm"),
    ("openai", 'Sách giả giá 1 đồng', "rag-mock"), ("ollama", '{"order":[7]}', "rag-mock"),
])
def test_llm_grounding(provider, completion, mode):
    def handle(req):
        assert json.loads(req.content)["model"] == "test-model"
        if provider == "openai":
            assert req.url.path == "/v1/chat/completions"
            return httpx.Response(200, json={"choices": [{"message": {"content": completion}}]})
        assert req.url.path == "/api/chat"
        return httpx.Response(200, json={"message": {"content": completion}})
    with TestClient(create_app(httpx.MockTransport(handle))) as c:
        c.post("/api/sync-product", json=BOOK).raise_for_status()
        c.put(SETTINGS, headers=ADMIN, json={"provider": provider, "apiUrl": "http://llm.test/v1",
              "model": "test-model", "ollamaUrl": "http://ollama.test", "ollamaModel": "test-model"}).raise_for_status()
        result = ask(c, "Gợi ý Haibara tập 3")
        assert result["mode"] == mode and "130.000 đ" in result["answer"] and "Sách giả" not in result["answer"]


def test_health_and_prometheus_exposition(api):
    api.post("/api/sync-product", json=BOOK).raise_for_status()
    ask(api, "Tìm Haibara")
    status = api.get("/health").json()
    assert status["dbBackend"] == "sqlite" and status["rabbitmq"] == "disabled" and status["status"] == "ok"
    res = api.get("/metrics")
    assert res.status_code == 200 and "text/plain; version=0.0.4" in res.headers["Content-Type"]
    for family, kind in [("rag_http_requests_total", "counter"), ("rag_http_latency_seconds", "histogram"),
                         ("rag_stage_seconds", "histogram"), ("rag_indexed_books", "gauge"),
                         ("rag_sync_events_total", "counter")]:
        assert f"# TYPE {family} {kind}\n" in res.text
    gauge, = [s for s in res.text.splitlines() if s.startswith("rag_indexed_books ")]
    assert float(gauge.split()[1]) == 1
    for stage in ("parse", "metadata_filter", "vector_search", "rerank", "generate"):
        assert f'rag_stage_seconds_count{{stage="{stage}"}}' in res.text
    assert 'le="+Inf"' in res.text and 'route="/api/assistant/ask"' in res.text


def test_followup_does_not_replay_previous_cart_command(api):
    api.post("/api/sync-product", json=BOOK).raise_for_status()
    first = ask(api, "Thêm Bí mật Haibara tập 3 bìa cứng vào giỏ", headers=USER)
    assert first["actions"][0]["type"] == "ADD_TO_CART"
    followup = ask(api, "Cuốn này giá bao nhiêu?", headers=USER)
    assert followup["actions"] == [] and followup["recommendedProducts"][0]["variantId"] == 11
    ambiguous = ask(api, "Thêm Bí mật Haibara vào giỏ")
    assert ambiguous["actions"] == [] and "phiên bản nào" in ambiguous["answer"]


def test_restart_recovers_history_settings_and_knowledge(monkeypatch):
    directory = ROOT / ".test-tmp" / uuid4().hex
    monkeypatch.setenv("SQLITE_DB_PATH", str(directory / "rag.db"))
    transport = httpx.MockTransport(lambda _: httpx.Response(503))
    with TestClient(create_app(transport)) as first:
        first.post("/api/sync-product", json=BOOK).raise_for_status()
        first.post(DOCS, headers=ADMIN, json={"title": "Giao hàng", "content": "Nhận sách tại quầy."}).raise_for_status()
        first.put(SETTINGS, headers=ADMIN, json={"temperature": 0.7}).raise_for_status()
        ask(first, "Tìm Haibara", headers=USER)
        backend = first.get("/health").json()["vectorBackend"]
    with TestClient(create_app(transport)) as second:
        assert len(second.get(HISTORY, headers=USER).json()) == 2
        assert second.get(SETTINGS, headers=ADMIN).json()["temperature"] == 0.7
        assert "Nhận sách tại quầy" in ask(second, "Chính sách giao hàng?")["answer"]
        assert second.get("/health").json()["chromaBookCount"] == (1 if backend == "chroma" else 0)
        if backend == "chroma":
            assert ask(second, "Tìm Haibara")["recommendedProducts"][0]["bookId"] == 7


def test_online_db_connection_settings_and_offline_fallback(monkeypatch):
    connect = Mock(side_effect=pymysql.OperationalError(2003, "offline"))
    monkeypatch.setattr(pymysql, "connect", connect)
    monkeypatch.setenv("ONLINE_DB_HOST", "tidb.test")
    monkeypatch.setenv("ONLINE_DB_PORT", "4010")
    monkeypatch.setenv("ONLINE_DB_PARAMS", "sslMode=VERIFY_IDENTITY")
    monkeypatch.setenv("RAG_DB_NAME", "conan_rag")
    repo = Repository()
    try:
        assert repo.backend == "sqlite"
        args = connect.call_args.kwargs
        assert (args["database"], args["host"], args["port"]) == ("conan_rag", "tidb.test", 4010)
        assert args["ssl"].check_hostname and args["ssl"].verify_mode == ssl.CERT_REQUIRED
        assert repo.settings()["enabled"]
    finally:
        repo.close()


def test_failed_knowledge_write_rolls_back_document(api, monkeypatch):
    def unavailable(entries):
        if list(entries):
            raise RuntimeError("index unavailable")
    monkeypatch.setattr(api.app.state.store.knowledge, "upsert", unavailable)
    with pytest.raises(RuntimeError, match="index unavailable"):
        api.post(DOCS, headers=ADMIN, json={"title": "Đổi trả", "body": "Chính sách mẫu"})
    assert api.get(DOCS, headers=ADMIN).json() == []


def test_failed_payment_refresh_remains_unacknowledged(api):
    channel = Mock()
    with pytest.raises(httpx.ConnectError):
        api.app.state.rabbit.receive(channel, SimpleNamespace(routing_key="order.paid", delivery_tag=1),
                                     None, b'{"orderId":"order-1"}')
    channel.basic_ack.assert_not_called()
    channel.basic_reject.assert_not_called()
