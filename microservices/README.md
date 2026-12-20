# Nhà sách Conan — Kiến trúc Microservices (Phương án B)

Thư mục `microservices/` chứa toàn bộ kiến trúc **4 Microservices + API Gateway + RabbitMQ + RAG AI (FastAPI + ChromaDB) + Prometheus/Grafana + CI/CD Watchtower**, đồng thời giữ nguyên thư mục `backend/` cũ để đối chiếu.

---

## 1. Thành phần hệ thống

| Thành phần | Công nghệ | Cổng | Vai trò |
| --- | --- | --- | --- |
| **API Gateway** | Nginx (`gateway/`) | `8180` → `80` | Định tuyến, `auth_request` xác thực tập trung, rate-limit, gắn `X-Request-Id` |
| **Frontend** | React + Vite (`../frontend`) | nội bộ `80` | Giao diện cửa hàng, giỏ hàng, quản trị, chat AI |
| **identity-service** | Quarkus 3.27.2 (Java 17) | `8081` | Đăng nhập/đăng ký, quản lý session cookie, hồ sơ, địa chỉ Việt Nam, admin users |
| **catalog-service** | Quarkus 3.27.2 (Java 17) | `8082` | Sách, SKU, khóa tồn kho 2 bước, `PricingPolicy`, `PromotionCampaign` |
| **order-payment-service** | Quarkus 3.27.2 (Java 17) | `8083` | Đặt hàng idempotent, Voucher, VietQR + Webhook SePay, đối soát, trả hàng |
| **rag-ai-service** | Python 3.12 FastAPI + ChromaDB | `8000` | Pipeline RAG 5 bước (từ `laptop-rag-copilot`), Vector DB, Trợ lý khách hàng & Admin |
| **RabbitMQ** | RabbitMQ 3.13 Management | `5672` / `15672` | Event Bus bất đồng bộ (AMQP Topic Exchange `conan.events`) |
| **Prometheus + Grafana** | Prometheus + Grafana | `9090` / `3000` | Giám sát tập trung metrics, độ trễ, RAM/JVM, trạng thái UP/DOWN |
| **Watchtower + GH Actions** | CI/CD + Auto-update | — | Tự động build, push image lên GHCR và cập nhật container rolling restart |

---

## 2. Cấu hình CSDL Online (TiDB)

Hệ thống tự động đọc thông tin DB online đã cấu hình sẵn trong file `.env` ở thư mục gốc (`ONLINE_DB_HOST`, `ONLINE_DB_PORT`, `ONLINE_DB_USER`, `ONLINE_DB_PASSWORD`, `BOOKSHOP_DB_NAME`):

- **Mặc định (chạy ngay với dữ liệu hiện có):** Các service kết nối vào schema `conan_bookshop` hiện có với bảng lịch sử Flyway riêng (`flyway_history_identity`, `flyway_history_catalog`, `flyway_history_orders`) và `baseline-on-migrate=true`.
- **Tách Database-per-Service trên TiDB (tùy chọn):** Chạy `microservices/sql/init-microservices-db.sql` trên TiDB và khai báo `IDENTITY_DB_NAME=conan_identity`, `CATALOG_DB_NAME=conan_catalog`, `ORDERS_DB_NAME=conan_orders` trong `.env`.

---

## 3. Hướng dẫn chạy toàn hệ thống

Từ thư mục gốc dự án (`BaiTapLon/`):

```powershell
# Chạy toàn bộ 4 Microservices + Gateway + Frontend + RabbitMQ + Prometheus + Grafana
docker compose --env-file .env -f microservices/docker-compose.yml up --build -d

# Bật kèm Watchtower để demo cập nhật tự động khi thi (máy local)
docker compose --env-file .env -f microservices/docker-compose.yml --profile autoupdate up -d
```

### Triển khai tự động lên Azure VPS (Portainer + Nginx Proxy Manager)
File `microservices/docker-compose.vps.yml` đã tối ưu RAM cho VPS, gắn vào mạng `web` (không mở port ra ngoài), gọi trực tiếp `9router:20128/v1` và dùng DB online TiDB:
1. Push nhánh code lên GitHub → GitHub Actions tự chạy test và đẩy 6 image lên `ghcr.io/<owner>/conan-ms/*`.
2. Trên **Portainer → Stacks → + Add stack → Repository**:
   - Repository URL: `https://github.com/Mainca123/System-CONAN`
   - Reference: `refs/heads/feat/microservices-option-b` (hoặc `refs/heads/main` sau khi merge)
   - Compose path: `microservices/docker-compose.vps.yml`
   - Nhập biến môi trường TiDB (`ONLINE_DB_HOST`, `ONLINE_DB_PORT`, `ONLINE_DB_USER`, `ONLINE_DB_PASSWORD`, `BOOKSHOP_DB_NAME`, `LLM_API_KEY`...) và bật **Stack webhook**.
3. Dán URL webhook của Portainer vào GitHub Repo **Settings → Secrets → Actions → `PORTAINER_WEBHOOK_URL`**. Từ lúc này mỗi lần `git push`, GitHub Actions build xong sẽ gọi webhook để VPS tự pull image mới và redeploy tự động.
4. Trên **Nginx Proxy Manager → Proxy Hosts** (bật Block Common Exploits + Websockets + Force SSL + HTTP/2):
   - `conan.mainca-it.duckdns.org` → `conan-gateway:80` *(Advanced: thêm `proxy_read_timeout 120s;`)*
   - `grafana-conan.mainca-it.duckdns.org` → `conan-grafana:3000`
   - `mq-conan.mainca-it.duckdns.org` → `conan-rabbitmq:15672`

### Các đường dẫn truy cập khi demo
- **Ứng dụng Web (qua API Gateway):** `http://localhost:8180`
- **Swagger UI từng service:**
  - Identity: `http://localhost:8081/q/swagger-ui/`
  - Catalog: `http://localhost:8082/q/swagger-ui/`
  - Order-Payment: `http://localhost:8083/q/swagger-ui/`
  - RAG AI (FastAPI): `http://localhost:8000/docs`
- **RabbitMQ Management UI:** `http://localhost:15672` (`conan` / `conan123`)
- **Prometheus:** `http://localhost:9090/targets`
- **Grafana Dashboard:** `http://localhost:3000` (`admin` / `admin123`)

---

## 4. Bản chất & Ứng dụng cụ thể của AI + RAG trong dự án

- **Bản chất LLM (AI):** Mô hình ngôn ngữ lớn giỏi hiểu ngôn ngữ tự nhiên tiếng Việt và sinh câu trả lời mạch lạc, nhưng **không biết dữ liệu nội bộ thời gian thực** (giá bán, khuyến mãi, tồn kho, danh sách tập Conan hiện có) và dễ bị **ảo giác (hallucination)**.
- **Bản chất RAG (Retrieval-Augmented Generation):** Bổ sung bước **Truy xuất (Retrieval)** từ Vector Database (**ChromaDB**) trước khi đưa ngữ cảnh thực tế (**Augmentation**) vào LLM (**Generation**), ràng buộc LLM chỉ được trả lời dựa trên dữ liệu đã truy xuất.
- **Ứng dụng cụ thể trong Nhà sách Conan (Pipeline 5 bước):**
  1. **Query Parser:** Tách ý định mua/so sánh, ngân sách (`dưới 200k`), nhân vật (`Kid`, `Haibara`, `Akai`), định dạng (`bìa cứng`, `boxset`).
  2. **Metadata Filter:** Lọc cứng theo giá bán, tình trạng còn hàng (`available > 0`), khuyến mãi.
  3. **Vector Search (ChromaDB):** Tìm kiếm ngữ nghĩa theo mô tả vụ án, nội dung tập truyện và tài liệu chính sách cửa hàng.
  4. **Scoring / Re-ranking Engine:** Chấm điểm kết hợp độ tương đồng vector + khớp giá + khớp nhân vật/thể loại + ưu tiên sản phẩm còn hàng/đang giảm giá.
  5. **Grounded Generation & Actionable UI:** Trả JSON có cấu trúc kèm `recommendedProducts` và `actions` (nút mở sách / thêm vào giỏ ngay trong chat). Đồng thời đồng bộ dữ liệu real-time từ `catalog-service` qua **RabbitMQ (`catalog.book.upserted`)**.
  6. **Trợ lý Kinh doanh cho Admin (`/api/admin/assistant/ask`):** Gọi trực tiếp metrics thực từ `catalog-service` và `order-payment-service` để báo cáo doanh thu, đơn hàng, tồn kho sắp hết mà không bịa số liệu.

---

## 5. Kịch bản Demo Cập nhật Tự động & Giám sát lúc thi (2–3 phút)

1. **Mở sẵn 3 tab giám sát:**
   - Tab 1: Grafana (`http://localhost:3000`) — hiển thị 4/4 service **UP** và biểu đồ uptime + request rate.
   - Tab 2: RabbitMQ (`http://localhost:15672`) — hiển thị exchange `conan.events` và 2 queue `rag.catalog.sync`, `catalog.order.events`.
   - Tab 3: Trang web (`http://localhost:8180`) + kiểm tra version header `X-Gateway-Version`.
2. **Thực hiện cập nhật mã nguồn (kịch bản đã thiết kế sẵn):**
   - Ví dụ: Cập nhật header `X-Gateway-Version "conan-ms-v1.1"` trong `microservices/gateway/default.conf` hoặc cập nhật trọng số chấm điểm/chào hỏi trong `microservices/rag-ai-service/`.
   - Chạy `git add`, `git commit -m "chore(demo): release v1.1"`, `git push origin main`.
3. **Quan sát CI/CD & Auto-Update:**
   - GitHub Actions (`.github/workflows/microservices-ci-cd.yml`) tự chạy unit test Quarkus + Pytest → build & push image mới lên GHCR.
   - **Watchtower** tự động phát hiện image mới (chu kỳ 30s), thực hiện **rolling restart** chỉ container vừa đổi.
   - Quay lại **Grafana**: thấy đường `process_uptime_seconds` của service vừa cập nhật reset về 0, các service khác vẫn giữ uptime liên tục (không downtime toàn hệ thống), health check nhanh chóng quay lại **UP (xanh)**.
   - Quay lại Web: kiểm tra tính năng/version mới đã có hiệu lực mà không cần thao tác tay trên server.

---

## 6. Đánh giá theo "4 đỉnh hình quả trâm / hình thoi" của Microservices

1. **Đỉnh 1 — Kiến trúc & Phân rã dịch vụ (Decomposition & Gateway):**
   - Tách rõ 4 Bounded Context (`identity`, `catalog`, `order-payment`, `rag-ai`) theo nguyên lý Single Responsibility, đi qua điểm vào duy nhất Nginx API Gateway với `auth_request` tập trung.
2. **Đỉnh 2 — Truyền thông đa cơ chế (Multi-protocol Communication):**
   - **Đồng bộ REST/HTTP:** Checkout gọi `identity-service` kiểm tra địa chỉ và `catalog-service` khóa tồn kho 2 bước (đảm bảo nhất quán mạnh, chống oversell).
   - **Bất đồng bộ AMQP (RabbitMQ):** `catalog-service` phát `catalog.book.upserted` để `rag-ai-service` cập nhật ChromaDB; `order-payment-service` phát `order.paid` / `order.cancelled` / `order.returned`.
   - **Webhook Callback:** Nhận giao dịch thanh toán tự động từ cổng **SePay**.
3. **Đỉnh 3 — Dữ liệu & Khả năng chịu lỗi (Data Autonomy & Resilience):**
   - Mỗi service quản lý schema/Flyway riêng biệt (không có Foreign Key chéo giữa các domain); `rag-ai-service` sở hữu riêng ChromaDB và có chế độ **Mock/Offline** + fallback khi LLM/RabbitMQ tạm gián đoạn; `order-payment-service` hỗ trợ **Idempotency-Key** và khóa tồn kho 2 bước.
4. **Đỉnh 4 — Vận hành, Giám sát & Tự động hóa (Observability & CI/CD):**
   - Logging có `X-Request-Id` xuyên suốt Gateway → Services; Health Check (`/q/health`, `/health`); Metrics tập trung bằng **Prometheus + Grafana**; Cập nhật tự động qua **GitHub Actions + Watchtower**.
