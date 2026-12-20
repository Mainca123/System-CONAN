# Báo cáo Tổng kết Triển khai Microservices — Nhà sách Conan (21/12/2026)

Hệ thống **Microservices Phương án B** đã được triển khai, tự động cập nhật thành công và kiểm thử đầu cuối (E2E) **100% XANH** trên VPS miễn phí thứ 2 **`server-conan`** (`Azure Standard_B2pts_v2`, Arm64, 2 vCPU, 1 GiB RAM + 2 GB Swap, Japan East).

---

## 1. Các đường dẫn truy cập thực tế (đều đã kiểm thử `200 OK`)

| Dịch vụ | URL | Tài khoản mặc định | Ghi chú |
| --- | --- | --- | --- |
| **Web Nhà sách Conan (API Gateway + FE)** | `https://conan.maincadev.me` | Admin: `admin@conan.vn` / `Admin@1234` <br> Staff: `staff@conan.vn` / `Staff@1234` | HTTPS qua Cloudflare Flexible SSL, Cookie phiên + `auth_request` |
| **Grafana Monitoring** | `https://grafana.maincadev.me` | `admin` / `admin123` | Tự nạp sẵn Dashboard **"Nhà sách Conan — Microservices & RAG Monitoring"** (7 panels) |
| **RabbitMQ Management UI** | `https://mq.maincadev.me` | `conan` / `conan123` | Theo dõi exchange `conan.events` và queues `rag.catalog.sync`, `catalog.order.events` |
| **Portainer Quản lý Container** | `https://portainer.mainca-it.duckdns.org` | Tài khoản Portainer sẵn có | Environment `server-conan` (Agent port `9001`), Stack `conan-microservices` |
| **Beszel Hạ tầng VPS** | `https://monitor.mainca-it.duckdns.org` | Tài khoản Beszel sẵn có | Hệ thống `conan server` (`vm-conan.maincadev.me:45876`) |

---

## 2. Kết quả kiểm thử tự động & trực tiếp (E2E Live Verification)

### A. Kiểm thử mã nguồn & CI/CD (GitHub Actions — nhánh `feat/microservices-option-b`)
- **Quarkus Microservices (`mvn test`):** PASS 100% (4 module: `common-lib`, `identity-service`, `catalog-service`, `order-payment-service`, 11/11 `@QuarkusTest`).
- **RAG AI Service (`pytest`):** PASS 100% (36/36 test với ChromaDB & Prometheus).
- **Build & Push Multi-arch (`linux/amd64,linux/arm64`):** 8/8 image GHCR (`gateway`, `frontend`, `identity-service`, `catalog-service`, `order-payment-service`, `rag-ai-service`, `prometheus`, `grafana`) build & push xanh.
- **Tự động cập nhật (Auto-Update Webhook):** Đã xác minh chạy thực tế end-to-end qua commit `df1f54a` → GitHub Actions tự gọi `PORTAINER_WEBHOOK_URL` → Portainer tự kéo image mới (`pull_policy: always`) và cập nhật toàn bộ stack trên `server-conan` không cần thao tác tay.

### B. Kết quả kiểm thử API trực tiếp trên `maincadev.me`
| Kiểm tra | Kết quả | Chi tiết xác minh |
| --- | --- | --- |
| `GET https://conan.maincadev.me/` | **200 OK** | Giao diện React SPA tải bình thường |
| `GET /gateway/health` | **200 OK** | `{"status":"UP","gateway":"conan-api-gateway","version":"1.0.0"}` |
| `GET /api/addresses/provinces` | **200 OK** | `identity-service` trả danh mục tỉnh/thành Việt Nam |
| `GET /api/catalog` | **200 OK** | `catalog-service` trả **15 đầu sách** từ TiDB (`Thư viện lúc không giờ`, ...) |
| `POST /api/auth/login` & `GET /api/auth/me` | **200 OK** | Đăng nhập `admin@conan.vn` cấp cookie `conan_session`, xác thực qua Gateway |
| `GET /api/orders/admin` & `/api/vouchers/admin` | **200 OK** | `order-payment-service` nhận header `X-User-Role: admin` từ Gateway `auth_request` |
| `GET /api/admin/promotions` | **200 OK** | `catalog-service` phân quyền admin chuẩn |
| `POST /api/rag/reindex` | **200 OK** | `rag-ai-service` đồng bộ trực tiếp **15/15 sách** từ `catalog-service` vào ChromaDB |
| `POST /api/assistant/ask` (RAG tiếng Việt) | **200 OK** | Trả gợi ý thực tế (`sources=3`, `recommendedProducts=3`, kèm tên sách & giá thực) |
| `POST /api/admin/assistant/ask` | **200 OK** | Trợ lý kinh doanh cho Admin hoạt động bình thường |
| `GET https://grafana.maincadev.me/api/dashboards/uid/conan-ms-overview` | **200 OK** | Dashboard 7 panel tải chuẩn từ `/etc/grafana/dashboards` |
| `GET https://mq.maincadev.me/` | **200 OK** | Giao diện quản trị RabbitMQ hoạt động |

### C. Trạng thái Prometheus Targets (`up == 1`)
Tất cả **6/6 target** giám sát đều báo **UP (`1`)**:
- `identity-service = 1`
- `catalog-service = 1`
- `order-payment-service = 1`
- `rag-ai-service = 1`
- `rabbitmq = 1`
- `prometheus = 1`

### D. Tài nguyên thực tế trên `server-conan` (sau khi cả 11 container ổn định)
- **RAM:** `623 MB / 944 MB` (còn trống **321 MB available**)
- **Swap:** `948 MB / 2047 MB` (còn trống **1,099 MB**)

---

## 3. Các lỗi phát sinh trong đêm đã được tự động phát hiện & sửa dứt điểm
1. **Lỗi TiDB `'CREATE TABLE ... SELECT' is not implemented yet`** khi Flyway chạy `baseline-on-migrate`: Tạo `TiDbSafeFlywayMigrator` trong `common-lib` tự tạo bảng lịch sử bằng DDL chuẩn trước khi gọi `flyway.migrate()` (commit `3e539bf`).
2. **Lỗi thiếu cột trên bảng TiDB cũ (`sku.sale_percent`, các cột V8/V9 của `purchases`)**: Bổ sung migration nâng cấp an toàn `V2`, `V4`, `V6` dùng `ADD COLUMN IF NOT EXISTS` (commit `df1f54a`).
3. **Lỗi mount file config Prometheus/Grafana trên Portainer Agent từ xa**: Đóng gói sẵn config & dashboard vào 2 image `conan-ms/prometheus` và `conan-ms/grafana`, chuyển dashboard sang `/etc/grafana/dashboards` để không bị volume `grafana-data` che khuất (commit `b23c845` + `df1f54a`).
4. **Lỗi RabbitMQ restart lần đầu**: Dùng entrypoint mặc định của image `rabbitmq:3.13-management-alpine` và nâng `mem_limit: 320m` (commit `b32865c`).
5. **Tối ưu Auto-Update trên Portainer Community Edition**: Thêm `pull_policy: always` cho toàn bộ service để Portainer CE Webhook tự kéo image mới mỗi lần `git push` (commit `1167a64`).

---

## 4. Việc duy nhất còn lại cho sáng mai (để kịp hạn nộp 17h ngày 24/12/2026)
1. **Chụp ảnh màn hình cho Báo cáo nộp lần 2:**
   - Giao diện Web + Chat AI RAG (`https://conan.maincadev.me`)
   - Dashboard Grafana 6/6 target UP (`https://grafana.maincadev.me`)
   - Giao diện RabbitMQ Exchanges/Queues (`https://mq.maincadev.me`)
   - Màn hình Beszel (`https://monitor.mainca-it.duckdns.org`) và GitHub Actions CI/CD xanh (`feat/microservices-option-b`).
2. **Xuất báo cáo `.doc` và `.pdf`**, đóng gói kèm code + CSDL (`microservices/sql/` + migrations) + tài liệu TKHT & hướng dẫn cài đặt (`microservices/README.md`) thành file `Nhom10-lan2.rar`.
3. *(Tùy chọn)* Khi hài lòng thì merge nhánh `feat/microservices-option-b` vào `main`.
