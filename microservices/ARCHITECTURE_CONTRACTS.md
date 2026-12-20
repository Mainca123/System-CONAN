# Conan Bookshop Microservices — Shared Contracts (Option B)

> **CRITICAL RULE:** Do NOT modify `backend/` (keep the original monolith untouched). All new microservice code lives inside `microservices/`.

## 1. Service Topology & Ports

| Service | Tech | Internal Port | Public Prefix (via Gateway) |
| --- | --- | --- | --- |
| `gateway` | Nginx | `80` (host `${GATEWAY_PORT:-8180}`) | `/` |
| `frontend` | React + Vite (built from `../frontend`) | `80` | `/` (default fallback) |
| `identity-service` | Quarkus 3.27.2 (Java 17) | `8081` | `/api/auth`, `/api/accounts`, `/api/addresses`, `/api/admin/users` |
| `catalog-service` | Quarkus 3.27.2 (Java 17) | `8082` | `/api/catalog`, `/api/admin/promotions` |
| `order-payment-service` | Quarkus 3.27.2 (Java 17) | `8083` | `/api/orders`, `/api/payments`, `/api/returns`, `/api/vouchers` |
| `rag-ai-service` | Python 3.12 FastAPI + ChromaDB | `8000` | `/api/assistant`, `/api/admin/assistant`, `/api/rag` |
| `rabbitmq` | RabbitMQ 3.13 Management | `5672` / `15672` / `15692` | Internal + host `15672` |
| `prometheus` | Prometheus | `9090` | Host `9090` |
| `grafana` | Grafana | `3000` | Host `3000` |

## 2. Gateway Authentication Contract (`auth_request`)

Frontend continues sending cookie `conan_session` and CSRF header `X-Conan-Request: 1`.

1. Nginx `auth_request` calls `GET http://identity-service:8081/internal/auth/introspect` forwarding `Cookie`.
2. `identity-service` ALWAYS returns `200 OK` (so public endpoints are never blocked):
   - Always includes header: `X-Internal-Auth: <INTERNAL_SERVICE_SECRET>` (default `conan-internal-dev-secret`).
   - When cookie maps to an active session, also includes headers:
     - `X-User-Id`: user ID string
     - `X-User-Email`: email
     - `X-User-Name`: URL-encoded UTF-8 displayName (`URLEncoder.encode(name, UTF_8)`)
     - `X-User-Role`: `admin`, `staff`, or `customer`
   - When anonymous or expired, `X-User-Id`, `X-User-Email`, `X-User-Name`, `X-User-Role` are omitted/empty.
3. Nginx copies `X-User-Id`, `X-User-Email`, `X-User-Name`, `X-User-Role`, and `X-Internal-Auth` onto upstream requests to `catalog-service`, `order-payment-service`, and `rag-ai-service`.
4. Downstream services authenticate requests when `X-Internal-Auth` matches `conan.internal.secret` AND `X-User-Id` is non-blank. Direct internal calls between services also pass `X-Internal-Auth: <secret>`.

## 3. Online Database Configuration (TiDB / MySQL)

All services read the online DB env vars from root `.env`:
- `ONLINE_DB_HOST`, `ONLINE_DB_PORT` (default `4000`), `ONLINE_DB_USER`, `ONLINE_DB_PASSWORD`, `ONLINE_DB_PARAMS` (`sslMode=VERIFY_IDENTITY&connectionTimeZone=UTC&characterEncoding=UTF-8`)
- `IDENTITY_DB_NAME` (default `${BOOKSHOP_DB_NAME:conan_bookshop}`)
- `CATALOG_DB_NAME` (default `${BOOKSHOP_DB_NAME:conan_bookshop}`)
- `ORDERS_DB_NAME` (default `${BOOKSHOP_DB_NAME:conan_bookshop}`)
- `RAG_DB_NAME` (default `${BOOKSHOP_DB_NAME:conan_bookshop}`)

Flyway isolation:
- `identity-service`: `quarkus.flyway.table=flyway_history_identity`, `quarkus.flyway.baseline-on-migrate=true`
- `catalog-service`: `quarkus.flyway.table=flyway_history_catalog`, `quarkus.flyway.baseline-on-migrate=true`
- `order-payment-service`: `quarkus.flyway.table=flyway_history_orders`, `quarkus.flyway.baseline-on-migrate=true`
- All migrations MUST use `CREATE TABLE IF NOT EXISTS` so they are idempotent on the existing online `conan_bookshop` database AND work on fresh separate schemas (`conan_identity`, `conan_catalog`, `conan_orders`).
- `%test` profile MUST use H2 in-memory (`MODE=MySQL`) with zero dependency on online DB or RabbitMQ.

## 4. Synchronous Internal REST APIs (Header: `X-Internal-Auth`)

### 4.1 `identity-service` (`http://identity-service:8081`)
- `GET /internal/auth/introspect` → `200 OK` + auth headers above.
- `POST /internal/address/validate`
  - Request: `{ "provinceCode": "01", "wardCode": "00001", "locality": "...", "addressDetail": "..." }`
  - Response `200`: `{ "formattedAddress": "..." }` (or `400` with `ErrorResponse` if invalid).

### 4.2 `catalog-service` (`http://catalog-service:8082`)
- `POST /internal/catalog/quote`
  - Request: `{ "items": [ { "skuId": 1, "qty": 2 } ] }`
  - Response `200`: `{ "items": [ { "skuId": 1, "bookId": 1, "title": "...", "genre": "...", "format": "...", "listPrice": 30000, "effectivePrice": 27000, "discountAmount": 3000, "promotionCampaignId": null, "promotionName": null, "available": 10, "reserved": 0, "stock": 10 } ] }`
- `POST /internal/catalog/reserve`
  - Request: `{ "orderId": "uuid", "userId": "user-id", "items": [ { "skuId": 1, "qty": 2 } ] }`
  - Response `200`: `{ "reserved": true, "reason": null, "items": [ /* same item shape as quote */ ] }` (or `reserved: false, reason: "OUT_OF_STOCK"`).
- `POST /internal/catalog/commit`
  - Request: `{ "orderId": "uuid", "actor": "system", "items": [ { "skuId": 1, "qty": 2 } ] }`
  - Response `200`: `{ "ok": true }`
- `POST /internal/catalog/release`
  - Request: `{ "orderId": "uuid", "actor": "system", "reason": "Order cancelled", "items": [ { "skuId": 1, "qty": 2 } ] }`
  - Response `200`: `{ "ok": true }`
- `POST /internal/catalog/restock`
  - Request: `{ "orderId": "uuid", "actor": "admin", "reason": "Return approved", "items": [ { "skuId": 1, "qty": 2 } ] }`
  - Response `200`: `{ "ok": true }`
- `GET /internal/catalog/books-for-rag`
  - Response `200`: JSON array of book details (`id`, `title`, `author`, `genre`, `description`, `minPrice`, `maxPrice`, `minEffectivePrice`, `hasPromotion`, `variants`: `[{ id, format, price, effectivePrice, salePercent, discountAmount, promotionName, stock, reserved, available }]`).
- `GET /internal/catalog/summary`
  - Response `200`: `{ "totalBooks": 10, "totalSkus": 20, "outOfStockSkus": 1, "lowStockSkus": 3, "activePromotions": 2, "lowStockItems": [ { "bookId": 1, "skuId": 1, "title": "...", "format": "...", "available": 2 } ] }`

### 4.3 `order-payment-service` (`http://order-payment-service:8083`)
- `GET /internal/orders/business-metrics`
  - Response `200`: `{ "totalOrders": 12, "confirmedOrders": 8, "pendingOrders": 2, "cancelledOrders": 2, "completedOrders": 5, "totalRevenue": 1500000, "todayRevenue": 250000, "unreconciledPayments": 1, "pendingReturns": 0, "topBooks": [ { "title": "...", "unitsSold": 15, "revenue": 450000 } ] }`

## 5. Asynchronous RabbitMQ Events (Topic Exchange: `conan.events`)

Connection env vars: `RABBITMQ_HOST` (default `rabbitmq`), `RABBITMQ_PORT` (`5672`), `RABBITMQ_USER` (`conan`), `RABBITMQ_PASSWORD` (`conan123`).

| Routing Key | Publisher | Consumer(s) | JSON Payload |
| --- | --- | --- | --- |
| `catalog.book.upserted` | `catalog-service` | `rag-ai-service` (queue `rag.catalog.sync`) | Full book object (same shape as item in `/internal/catalog/books-for-rag`) |
| `catalog.book.deleted` | `catalog-service` | `rag-ai-service` (queue `rag.catalog.sync`) | `{ "bookId": 123 }` |
| `order.paid` | `order-payment-service` | `catalog-service` (queue `catalog.order.events`), `rag-ai-service` (queue `rag.order.events`) | `{ "eventType": "ORDER_PAID", "orderId": "...", "orderCode": "...", "actor": "...", "total": 150000, "items": [{ "skuId": 1, "qty": 2 }] }` |
| `order.cancelled` | `order-payment-service` | `catalog-service` (queue `catalog.order.events`) | `{ "eventType": "ORDER_CANCELLED", "orderId": "...", "actor": "...", "reason": "...", "items": [{ "skuId": 1, "qty": 2 }] }` |
| `order.returned` | `order-payment-service` | `catalog-service` (queue `catalog.order.events`) | `{ "eventType": "ORDER_RETURNED", "orderId": "...", "actor": "...", "reason": "...", "items": [{ "skuId": 1, "qty": 2 }] }` |

## 6. `rag-ai-service` Public API Contract (exact Frontend compatibility)

Must match the exact paths and JSON shapes expected by `frontend/src/AssistantChat.jsx` and `frontend/src/Admin.jsx`:
- `POST /api/assistant/ask`
  - Request: `{ "question": "...", "history": [{ "role": "user"|"assistant", "text": "..." }] }`
  - Response: `{ "answer": "...", "sources": ["..."], "mode": "rag-chroma"|"rag-mock"|"rag-llm", "actions": [{ "type": "OPEN_BOOK"|"ADD_TO_CART", "label": "...", "bookId": 1, "variantId": 2, "title": "...", "price": 25000, "available": 10 }], "recommendedProducts": [...], "confidenceScore": 0.85 }`
- `GET /api/assistant/history` → `[{ "id": 1, "role": "user"|"assistant", "message": "...", "sources": ["..."], "createdAt": "ISO-8601" }]`
- `DELETE /api/assistant/history` → `204 No Content`
- `GET /api/assistant/settings` (admin only) → `{ "provider": "...", "apiUrl": "...", "model": "...", "ollamaUrl": "...", "ollamaModel": "...", "hasApiKey": true, "ragEnabled": true, "chromaDocsCount": 10 }`
- `PUT /api/assistant/settings` (admin only) → updates settings and returns `AiSettingsResponse`
- `GET /api/assistant/documents` (admin only) → `[{ "id": "...", "title": "...", "content": "..." }]`
- `POST /api/assistant/documents` (admin only) → `{ "id": "..." }`
- `PUT /api/assistant/documents/{id}` (admin only) → `204`
- `DELETE /api/assistant/documents/{id}` (admin only) → `204`
- `POST /api/admin/assistant/ask` (admin only)
  - Request: `{ "question": "..." }`
  - Response: `{ "answer": "...", "intent": "REVENUE"|"INVENTORY"|"ORDERS"|"RETURNS"|"GENERAL", "metrics": { ... }, "refused": false }`
- Direct RAG endpoints (inspired by `laptop-rag-copilot`):
  - `POST /api/chat`
  - `POST /api/sync-product`
  - `POST /api/sync-product/bulk`
  - `DELETE /api/sync-product/{bookId}`
  - `GET /health`
  - `GET /metrics` (Prometheus text exposition format)
