# Nhà sách Conan — Hệ thống Thương mại Điện tử Microservices & AI RAG

Hệ thống bán sách & truyện tranh **Nhà sách Conan** xây dựng theo kiến trúc **Microservices (4 dịch vụ nghiệp vụ độc lập)** kết hợp **API Gateway**, **Event-Driven Messaging (RabbitMQ)**, **AI + RAG 5 bước (FastAPI + ChromaDB)**, **Giám sát tập trung (Prometheus + Grafana)** và **CI/CD Tự động cập nhật (GitHub Actions + Portainer Webhook)**.

---

## 1. Kiến trúc & Các dịch vụ

| Thành phần | Công nghệ | Vai trò |
| --- | --- | --- |
| **API Gateway** (`microservices/gateway`) | Nginx | Định tuyến `/api/*`, xác thực cookie tập trung (`auth_request`), rate-limit, `X-Request-Id`, định tuyến subdomain Grafana & RabbitMQ |
| **Frontend** (`frontend/`) | React + Vite | Giao diện cửa hàng, xem trước 5 trang truyện tranh, giỏ hàng & VietQR, quản trị, khung chat AI RAG |
| **identity-service** (`:8081`) | Quarkus 3.27.2 (Java 17) | Đăng ký/đăng nhập, phiên cookie `conan_session`, hồ sơ, địa chỉ hành chính Việt Nam, quản lý tài khoản |
| **catalog-service** (`:8082`) | Quarkus 3.27.2 (Java 17) | Danh mục sách, SKU, khóa tồn kho 2 bước, nhật ký kho, `PricingPolicy`, `PromotionCampaign` |
| **order-payment-service** (`:8083`) | Quarkus 3.27.2 (Java 17) | Đặt hàng idempotent, Voucher, VietQR + SePay Webhook & đối soát, hoàn trả, lịch sử đơn hàng |
| **rag-ai-service** (`:8000`) | Python 3.12 FastAPI + ChromaDB | Pipeline RAG 5 bước (Query Parser → Metadata Filter → Vector Search → Scoring Engine → Grounded Generator + Mock Mode), đồng bộ sách qua RabbitMQ, Trợ lý kinh doanh Admin |
| **RabbitMQ** | RabbitMQ 3.13 Management | Event Bus bất đồng bộ (`conan.events`: `catalog.book.*`, `order.*`) |
| **Prometheus + Grafana** | Prometheus + Grafana | Giám sát metrics 4 service + RabbitMQ, dashboard tự động nạp sẵn |

---

## 2. Đường dẫn triển khai thực tế (Azure VPS Arm64 + Cloudflare)

- **Web & API Gateway:** `https://conan.maincadev.me`
- **Grafana Monitoring:** `https://grafana.maincadev.me`
- **RabbitMQ Management UI:** `https://mq.maincadev.me`

---

## 3. Cấu trúc thư mục

```text
.
├── .github/workflows/microservices-ci-cd.yml  # CI/CD: Maven + Pytest -> Build Multi-arch GHCR -> Portainer Webhook
├── frontend/                                  # React + Vite SPA + Playwright E2E tests
└── microservices/
    ├── pom.xml                                # Maven parent cho common-lib và 3 Quarkus services
    ├── common-lib/                            # Auth header mechanism, TiDB-safe Flyway, RabbitMQ EventBus, shared DTOs
    ├── identity-service/                      # Quarkus :8081
    ├── catalog-service/                       # Quarkus :8082
    ├── order-payment-service/                 # Quarkus :8083
    ├── rag-ai-service/                        # Python FastAPI + ChromaDB :8000
    ├── gateway/                               # Nginx API Gateway
    ├── monitoring/                            # Prometheus + Grafana configs & pre-built dashboard
    ├── sql/                                   # Script khởi tạo schema riêng trên TiDB/MySQL
    ├── docker-compose.yml                     # Chạy toàn bộ hệ thống trên máy local
    ├── docker-compose.vps-arm64.yml           # Triển khai trên Azure VPS Arm64 (Portainer + Cloudflare)
    ├── ARCHITECTURE_CONTRACTS.md              # Đặc tả hợp đồng REST & RabbitMQ giữa các service
    ├── MORNING_REPORT.md                      # Kết quả kiểm thử E2E & triển khai thực tế
    └── README.md                              # Hướng dẫn chạy, phân tích AI/RAG, kịch bản demo auto-update & 4 đỉnh hình thoi
```

---

## 4. Chạy & Kiểm thử nhanh trên máy Local

```powershell
# Kiểm thử 3 Quarkus microservices + common-lib (dùng H2 in-memory)
mvn -f microservices/pom.xml test

# Kiểm thử RAG AI Service (Python FastAPI)
python -m pytest microservices/rag-ai-service

# Khởi chạy toàn bộ hệ thống bằng Docker Compose (đọc DB online từ .env)
docker compose --env-file .env -f microservices/docker-compose.yml up --build -d
```

Xem hướng dẫn chi tiết, kịch bản demo **Cập nhật tự động + Giám sát lúc thi**, và phân tích **4 đỉnh hình thoi Microservice** tại [microservices/README.md](microservices/README.md).
