# Nhà sách Conan

Backend là một ứng dụng Quarkus chạy trên Java 17. React gọi các API Auth, Catalog, Orders, Accounts và Assistant trên cùng ứng dụng. Quarkus quản lý người dùng và phiên đăng nhập trong TiDB.

## Cấu trúc backend (Modular Monolith)

| Gói trong `backend/src/main/java/vn/conan` | Trách nhiệm |
| --- | --- |
| `common/config` | Cấu hình tập trung (`@ConfigMapping`), MapStruct `MappingConfig`, nạp `.env` cho `dev` |
| `common/domain`, `common/dto`, `common/exception` | Ngoại lệ nghiệp vụ, `ErrorResponse` chuẩn hóa và `GlobalExceptionMapper` |
| `common/observability` | `RequestCorrelationFilter` (`X-Request-Id` / MDC), Health Checks, Prometheus Metrics (`/q/metrics`) |
| `common/security` | Cookie phiên, CSRF `BrowserWriteFilter`, `AuthThrottle` (Caffeine), `CurrentUser` |
| `modules/auth` | Đăng ký, đăng nhập, quản lý phiên và bootstrap tài khoản quản trị |
| `modules/catalog` | Danh mục bộ truyện, phiên bản (SKU) và điều chỉnh tồn kho |
| `modules/orders` | Đặt hàng idempotent, khóa tồn kho chống oversell và vòng đời đơn hàng |
| `modules/accounts` | Hồ sơ người dùng và địa chỉ giao hàng mặc định |
| `modules/address` | Danh mục tỉnh/xã Việt Nam và gợi ý thôn/tổ dân phố |
| `modules/assistant` | Trợ lý tra cứu live + RAG, quản lý tài liệu và `AssistantThrottle` |

Mỗi module trong `modules/<tên>` được chia rõ 4 lớp: `api` (Controller + DTO + Bean Validation), `application` (Service interface & impl), `domain` (Entity + domain rules), và `infrastructure` (Repository + Mapper + external clients).

Flyway quản lý schema và dữ liệu mẫu tại `backend/src/main/resources/db/migration`. Đơn trả về `CONFIRMED`, `OUT_OF_STOCK` hoặc `PAYMENT_FAILED` ngay sau khi xử lý. Trợ lý đọc trực tiếp danh mục và tài liệu hiện có.

## Chạy Quarkus trên Windows

Từ thư mục dự án, mở PowerShell và chạy bằng JDK 17 trở lên cùng Maven. Backend đọc kết nối MySQL/TiDB từ `.env` ở thư mục gốc.

```powershell
.\backend\run-dev.ps1
```

Có thể chạy `mvn quarkus:dev` ngay trong thư mục `backend`. Ở chế độ dev, Quarkus đọc cấu hình DB từ `.env` ở thư mục gốc khi cấu hình đó chưa được cung cấp bởi môi trường hoặc `backend/.env`.

Backend mặc định nghe ở `http://localhost:8080`. Thiết lập `ONLINE_DB_HOST`, `ONLINE_DB_PORT`, `ONLINE_DB_USER`, `ONLINE_DB_PASSWORD` và tùy chọn JDBC theo `.env.example`. Có thể dùng bộ biến `DATABASE_URL`, `DATABASE_USER` và `DATABASE_PASSWORD` để trỏ đến một MySQL khác.

Schema mặc định là `conan_bookshop`. Tạo schema một lần bằng `sql/init-online-db.sql`. Flyway tạo bảng và dữ liệu mẫu khi khởi động. Trên TiDB đã cấu hình của dự án, schema này nằm cùng máy chủ với `catalog`, `orders`, `accounts` và `assistant`. Dữ liệu trong bốn schema cũ cần được chuyển riêng nếu muốn sử dụng trong monolith.

- Danh mục tại `http://localhost:8080/api/catalog`
- Swagger UI tại `http://localhost:8080/q/swagger-ui/`
- Health check tại `http://localhost:8080/q/health/ready`

Mở PowerShell thứ hai từ thư mục dự án để chạy giao diện.

```powershell
Set-Location frontend
npm ci
npm run dev
```

Mở `http://localhost:5173` và chọn **Đăng ký** hoặc **Đăng nhập** ở thanh trên cùng. Nếu cổng `5173` đang được ứng dụng khác dùng, chạy `npm run dev -- --port 5174` và mở `http://localhost:5174`. Vite chuyển các yêu cầu `/api` sang Quarkus ở cổng `8080`.

## Tài khoản và phiên đăng nhập

| API | Tác vụ |
| --- | --- |
| `POST /api/auth/register` | Tạo tài khoản khách hàng và mở phiên |
| `POST /api/auth/login` | Xác thực email, mật khẩu và cấp cookie phiên mới |
| `GET /api/auth/me` | Trả thông tin của người dùng trong phiên |
| `POST /api/auth/logout` | Thu hồi phiên trên máy chủ và xóa cookie |

Flyway tạo bảng `users` và `user_sessions`. Backend lưu mật khẩu dưới dạng bcrypt và lưu mã băm của cookie phiên. Phiên có thời hạn 24 giờ. Khi gọi API ghi dữ liệu bằng công cụ dòng lệnh, gửi header `X-Conan-Request: 1`. Trình duyệt gửi cookie `conan_session` tự động.

Để tạo tài khoản quản trị đầu tiên, đặt `AUTH_ADMIN_EMAIL` và `AUTH_ADMIN_PASSWORD` trong `.env` rồi khởi động backend. Bootstrap chỉ tạo tài khoản khi email chưa tồn tại. Khi HTTPS kết thúc tại proxy, đặt `AUTH_COOKIE_SECURE=true` để gửi cookie có cờ Secure.

## Địa chỉ giao hàng

Hồ sơ và giỏ hàng chọn theo tỉnh/thành phố → xã/phường/đặc khu → thôn, ấp hoặc tổ dân phố. Trường thôn nhận cả gợi ý và tên do người dùng nhập. Địa chỉ chi tiết gồm số nhà, đường, ngõ/hẻm hoặc tòa nhà. Backend kiểm tra quan hệ giữa mã tỉnh và mã xã. Đơn hàng lưu địa chỉ đầy đủ tại thời điểm đặt.

Danh mục trong `backend/src/main/resources/address/vietnam.json` được rút gọn từ [dữ liệu mở Địa Chỉ Việt](https://diachiviet.com/du-lieu-mo/) theo giấy phép [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Bản nguồn tạo ngày 05/11/2026 theo văn bản có hiệu lực đến 20/09/2026. Hai cấp tỉnh và xã được phục vụ từ dữ liệu đóng gói. Gợi ý thôn lấy theo mã xã từ [VuiZ](https://diachi.vuiz.net/api/docs). Người dùng có thể nhập tên khi nguồn gợi ý thiếu dữ liệu.

## Chạy bằng Docker Compose

```powershell
docker compose up --build
```

Gateway phục vụ ứng dụng tại `http://localhost:8180` và chuyển API cùng Swagger UI tại `/q/swagger-ui/` đến container `backend`. Container đọc cùng cấu hình MySQL/TiDB trong `.env`. Đặt `GATEWAY_PORT` khi cần đổi cổng công khai.

Trợ lý có thể gọi Ollama hoặc API tương thích `/chat/completions` qua các biến trong `.env.example`. Để tải model Ollama mặc định trong Compose, chạy `docker compose exec ollama ollama pull qwen2.5:0.5b`. Khi dịch vụ mô hình không sẵn sàng, trợ lý trả về đoạn trích tìm được.

## Chạy demo H2 ngoại tuyến

H2 lưu dữ liệu tại `backend/data/conan.mv.db` khi chạy từ thư mục `backend`.

```powershell
Set-Location backend
mvn '-Dquarkus.profile=demo,dev' quarkus:dev
```

## Kiểm tra

```powershell
mvn -f backend/pom.xml verify
docker compose config --quiet
```

`@QuarkusTest` dùng cơ sở dữ liệu H2 trong bộ nhớ để kiểm tra API danh mục và giao dịch khi hai khách đặt SKU cuối cùng.

Chạy Playwright với cơ sở dữ liệu kiểm thử riêng vì các kịch bản tạo tài khoản và đơn hàng. Đặt `AUTH_ADMIN_EMAIL=manager@example.test` và đặt `AUTH_ADMIN_PASSWORD` trùng với `PLAYWRIGHT_TEST_PASSWORD`. Bộ kiểm thử tự tạo tài khoản khách hàng. Có thể đặt `PLAYWRIGHT_BACKEND_URL` thành URL backend kiểm thử để Playwright tự mở Vite trên cổng `5176`. Nếu đã chạy sẵn giao diện thử nghiệm, đặt `PLAYWRIGHT_BASE_URL` thành URL giao diện đó.
