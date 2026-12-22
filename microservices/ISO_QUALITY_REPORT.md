# Báo cáo Đánh giá Chất lượng Hệ thống theo Chuẩn ISO — Nhà sách Conan (Microservices + AI RAG)

Tài liệu này ánh xạ chi tiết kiến trúc, nghiệp vụ, UI/UX, hiệu suất và bảo mật của dự án **Nhà sách Conan** theo bộ tiêu chuẩn quốc tế **ISO/IEC 25010**, **ISO 9241-210 / WCAG 2.1 AA**, **ISO/IEC 27001** và mô hình **4 đỉnh hình quả trâm / hình thoi Microservices** phục vụ báo cáo và bảo vệ đồ án.

---

## 1. Đánh giá Chất lượng Phần mềm theo ISO/IEC 25010 (8 Đặc tính)

| Đặc tính ISO/IEC 25010 | Cách triển khai thực tế trong Nhà sách Conan | Bằng chứng kiểm chứng |
| --- | --- | --- |
| **1. Functional Suitability** *(Độ phù hợp chức năng)* | Đầy đủ vòng đời TMĐT thực tế: Đăng ký/đăng nhập, địa chỉ VN 3 cấp, danh mục & SKU, **khóa tồn kho 2 bước**, `PricingPolicy`, `PromotionCampaign`, **Voucher** (public/private, giới hạn lượt), **Checkout Snapshot**, **VietQR + Webhook SePay & đối soát**, **Yêu cầu trả hàng**, **AI RAG 5 bước** tư vấn/so sánh/thêm giỏ và **Trợ lý Kinh doanh Admin**. | 11 `@QuarkusTest` + 36 `pytest` + E2E live trên `https://conan.maincadev.me` |
| **2. Performance Efficiency** *(Hiệu suất)* | Backend dùng **Quarkus 3.27.2** + **Caffeine Cache** + `SerialGC` tối ưu chỉ chạy gọn trong VPS **1 GB RAM Arm64**; API Gateway bật **Gzip** & cache immutable 1 năm cho `/assets/`; Frontend **React 19 + Vite code-splitting** + lazy loading modal/admin + skeleton shimmer; HTTP `Cache-Control` trên danh mục địa chỉ. | RAM thực ổn định ~617/944 MB sau 42h chạy liên tục; `/gateway/health` ~400ms, `/` ~700ms |
| **3. Compatibility** *(Tính tương thích)* | Phân tách **4 Microservices** giao tiếp qua hợp đồng chuẩn ([ARCHITECTURE_CONTRACTS.md](ARCHITECTURE_CONTRACTS.md)): **REST/JSON đồng bộ**, **RabbitMQ AMQP bất đồng bộ** (`conan.events`), **Webhook SePay**; hỗ trợ đa kiến trúc Docker (`linux/amd64` + `linux/arm64`). | 8/8 image GHCR chạy đa kiến trúc; OpenAPI/Swagger UI cho từng service |
| **4. Usability** *(Khả năng sử dụng — ISO 9241-210)* | Giao diện biên tập hiện đại, sắp xếp/lọc theo giá & tình trạng còn hàng, **Checkout Stepper 3 bước**, **Toast thông báo** `aria-live`, **Thẻ gợi ý sản phẩm trực tiếp trong khung chat AI** kèm nút Xem chi tiết & Thêm vào giỏ 1 chạm, xem trước 5 trang truyện tranh, hỗ trợ **Skip-to-content**, phím `Esc`, `:focus-visible`, `prefers-reduced-motion` (WCAG 2.1 AA). | Trải nghiệm mượt trên Desktop (1280px+), Tablet (768px) và Mobile (375px) |
| **5. Reliability** *(Độ tin cậy)* | **Idempotency-Key** chống đặt trùng đơn; **Transactional Outbox** (`catalog_event_outbox`, `orders_event_outbox`) + **Checkout Recovery** & **Stock Commands** chống mất đồng bộ khi lỗi mạng; **TiDB-safe Flyway Migrator**; **Anti-hallucination Guardrail** & **Offline/Mock Fallback** trên RAG AI khi LLM mất kết nối; tự động hủy đơn quá hạn thanh toán (`PaymentDeadlineScheduler`). | 11/11 container uptime liên tục 42+ giờ, 0 lần restart; SLA 100% trên Grafana |
| **6. Security** *(Bảo mật — ISO/IEC 27001)* | Mật khẩu băm **BCrypt**; Cookie phiên `HttpOnly` + `Secure` + mã băm SHA-256 trong DB; **Gateway `auth_request` tập trung** kèm bí mật nội bộ `X-Internal-Auth` bảo vệ toàn bộ `/internal/**`; chống **CSRF** (`X-Conan-Request`); **Rate-limit** theo IP trên Nginx & AuthThrottle; xác thực chữ ký **Webhook SePay**; bộ header bảo mật đầy đủ (`CSP`, `HSTS`, `Permissions-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `server_tokens off`, `Cache-Control: no-store` trên auth/payment). | Kiểm thử 401/403 trên mọi route admin & internal; bảo vệ SSL qua Cloudflare |
| **7. Maintainability** *(Khả năng bảo trì)* | Kiến trúc phân lớp sạch `api / application / domain / infrastructure` trong từng service; dùng chung `common-lib` tránh lặp code; log có **`X-Request-Id`** xuyên suốt Gateway → Services; chuẩn hóa `ErrorResponse` kèm `timestamp` & `requestId`; tách biệt Flyway schema history cho từng service (`flyway_history_*`). | Mỗi service build/test/deploy độc lập không ảnh hưởng dịch vụ khác |
| **8. Portability** *(Khả năng di động)* | Container hóa 100% bằng Docker Multi-stage Build (`amd64` + `arm64`); cấu hình hoàn toàn qua biến môi trường (12-Factor App); chạy được ngay cả local (Docker Compose), trên Azure VPS Arm64 (Portainer), lẫn bất kỳ Docker host nào mà không cần sửa code. | Triển khai tự động qua GitHub Actions → GHCR → Portainer Webhook |

---

## 2. Kiến trúc AI + RAG & Chống Ảo Giác (Grounded Generation)

- **Bản chất 2 công cụ:**
  - **LLM (AI):** Hiểu ý định tiếng Việt tự nhiên, so sánh và tổng hợp câu trả lời mạch lạc, nhưng không tự biết tồn kho/giá bán thời gian thực và có nguy cơ bịa số liệu (hallucination).
  - **RAG (Retrieval-Augmented Generation):** Truy xuất ngữ cảnh thực tế từ **ChromaDB Vector Database** (được đồng bộ real-time từ `catalog-service` qua **RabbitMQ `catalog.book.upserted`**) trước khi đưa vào LLM, kết hợp bộ kiểm chứng chống ảo giác để **không bao giờ bịa giá hay sách không tồn tại**.
- **Pipeline 5 bước trong `rag-ai-service`:**
  1. **Query Parser:** Tách ý định (`recommend`, `compare`, `price_inquiry`, `stock_check`, `plot_character`, `policy`), khoảng giá, nhân vật Conan, số tập, định dạng.
  2. **Metadata Filter:** Lọc theo giá, còn hàng (`available > 0`), khuyến mãi.
  3. **Vector Search (ChromaDB):** Tìm kiếm ngữ nghĩa theo nội dung tập truyện & tài liệu chính sách.
  4. **Scoring / Re-ranking Engine:** Chấm điểm kết hợp độ tương đồng vector + khớp giá + khớp nhân vật + ưu tiên còn hàng/khuyến mãi.
  5. **Grounded Generator + Actionable UI:** Gọi LLM (`9router` / OpenAI-compatible / Ollama) sinh tóm tắt tự nhiên kèm kiểm chứng thực tế + trả `recommendedProducts` hiển thị thẻ sách tương tác ngay trong khung chat.
- **Trợ lý Kinh doanh Admin (`/api/admin/assistant/ask`):** Gọi trực tiếp metrics thời gian thực từ `catalog-service` (`/internal/catalog/summary`) và `order-payment-service` (`/internal/orders/business-metrics`) để báo cáo doanh thu, đơn hàng, tồn kho thấp, khuyến mãi và từ chối truy vấn ngoài phạm vi.

---

## 3. Ánh xạ 4 Đỉnh Hình Quả Trâm / Hình Thoi Microservices

1. **Đỉnh 1 — Phân rã dịch vụ & API Gateway:** 4 Bounded Context (`identity`, `catalog`, `order-payment`, `rag-ai`) phía sau điểm vào duy nhất Nginx API Gateway (`auth_request`, rate-limit, CSP/HSTS, Gzip).
2. **Đỉnh 2 — Truyền thông đa cơ chế:** REST đồng bộ (Order ↔ Catalog/Identity), AMQP bất đồng bộ qua RabbitMQ (`conan.events`), Webhook callback từ cổng thanh toán SePay.
3. **Đỉnh 3 — Tự chủ dữ liệu & Chịu lỗi:** Tách biệt Flyway & schema theo từng service (không có khóa ngoại chéo domain), Vector DB ChromaDB độc lập, Transactional Outbox, Idempotency-Key, và RAG Fallback.
4. **Đỉnh 4 — Giám sát & Tự động cập nhật:** **Prometheus + Grafana** (10-panel ISO SLA Dashboard theo dõi UP/DOWN, SLA %, 5xx %, latency từng bước RAG, JVM Heap, RabbitMQ, Uptime), **Beszel** hạ tầng server, và pipeline **GitHub Actions → GHCR → Portainer Webhook** tự động rolling-update khi `git push`.
