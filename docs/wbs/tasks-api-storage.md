# Phân hệ Backend API, CSDL Quản trị, Báo cáo Lô & Observability (`API-001` → `API-019`)

> Nguồn đồng bộ 1:1 từ sheet **`Tasks - API & Storage`** trong file `docs/Kế hoạch triển khai demo chương trình - CSLA.xlsx`.
> Tổng khối lượng phân hệ: **19 Tasks** — **65 Story Points**.

## Bảng Tổng hợp Nhanh

| Mã Task | Đợt (Wave) | Sprint | Tên công việc | Phụ trách | Ưu tiên | SP | Phụ thuộc | Trạng thái |
| :---: | :---: | :---: | :--- | :--- | :---: | :-: | :--- | :---: |
| `API-001` | Đợt 0 | Sprint 1 | Thiết kế kiến trúc kết hợp EDA & Microservices, mô hình 4+1 Views, đánh giá ATAM & đặc tả 8 API cốt lõi | **Vũ Anh Minh** | Bắt buộc | 2 | Không | Hoàn thành |
| `API-002` | Đợt 3 | Sprint 2 | Khởi tạo apps/api-service (NestJS Modular 3 lớp), cấu hình ValidationPipe, Winston Logger & Singleton Clients | **Vũ Anh Minh** | Bắt buộc | 3 | `STR-001`, `INF-005` | Chưa thực hiện |
| `API-003` | Đợt 3 | Sprint 2 | Thiết kế schema.prisma & chạy migration khởi tạo 6 bảng quản trị (users, roles, alert_rules, incidents, daily_reports, audit_logs) | **Dương Việt Nam** | Bắt buộc | 4 | `API-002`, `WEB-001` | Chưa thực hiện |
| `API-004` | Đợt 3 | Sprint 2 | Viết prisma/seed.ts tạo 3 vai trò RBAC, 3 tài khoản mẫu (admin, engineer, manager) & bộ quy tắc cảnh báo mặc định | **Dương Việt Nam** | Bắt buộc | 2 | `API-003` | Chưa thực hiện |
| `API-005` | Đợt 5 | Sprint 4 | Xây dựng AuthModule với POST /api/v1/auth/login đối chiếu bcrypt và cấp phát Bearer JWT chứa thông tin vai trò | **Vũ Anh Minh** | Bắt buộc | 4 | `API-004` | Chưa thực hiện |
| `API-006` | Đợt 5 | Sprint 4 | Xây dựng JwtAuthGuard & RolesGuard kiểm soát chặt quyền truy cập cho từng endpoint theo ma trận Bảng PL.1 | **Vũ Anh Minh** | Bắt buộc | 4 | `API-005` | Chưa thực hiện |
| `API-007` | Đợt 5 | Sprint 4 | Xây dựng AuditService tự động ghi vết vào bảng audit_logs cho các thao tác đăng nhập & thay đổi quy tắc quản trị | **Vũ Anh Minh** | Quan trọng | 3 | `API-006` | Chưa thực hiện |
| `API-008` | Đợt 5 | Sprint 4 | Xây dựng POST /api/v1/logs/search biên dịch Elasticsearch Query DSL đa chiều kèm date_histogram aggregation | **Dương Việt Nam** | Bắt buộc | 4 | `API-006`, `STR-017` | Chưa thực hiện |
| `API-009` | Đợt 5 | Sprint 4 | Tích hợp cơ chế kiểm tra Cache Hit / Cache Miss trên Redis (SETEX search:{query_hash} 30) cho API tìm kiếm | **Dương Việt Nam** | Bắt buộc | 3 | `API-008` | Chưa thực hiện |
| `API-010` | Đợt 5 | Sprint 4 | Xây dựng GET /api/v1/incidents (lọc/phân trang) và PATCH /api/v1/incidents/:id/status cập nhật tiến độ xử lý | **Nguyễn Trung Hiếu** | Bắt buộc | 3 | `API-006`, `STR-006` | Chưa thực hiện |
| `API-011` | Đợt 7 | Sprint 5 | Xây dựng GET/POST /api/v1/alert-rules & PUT /api/v1/alert-rules/:id kèm phát sự kiện Redis Pub/Sub rules:updated | **Nguyễn Trung Hiếu** | Bắt buộc | 3 | `API-007` | Chưa thực hiện |
| `API-012` | Đợt 7 | Sprint 5 | Xây dựng BatchReportCronService chạy tổng hợp thống kê ngày độc lập trên Elasticsearch (0% chạm DB nghiệp vụ) | **Nguyễn Văn Nghiệp** | Quan trọng | 4 | `API-006`, `STR-017` | Chưa thực hiện |
| `API-013` | Đợt 7 | Sprint 5 | Hiện thực module sinh tệp báo cáo vận hành chuẩn định dạng PDF và Excel (.xlsx) kèm gửi thông báo email | **Nguyễn Văn Nghiệp** | Quan trọng | 4 | `API-012` | Chưa thực hiện |
| `API-014` | Đợt 7 | Sprint 5 | Xây dựng GET /api/v1/reports/daily và GET /api/v1/reports/:id/export?format=pdf\|xlsx phục vụ 3 vai trò RBAC | **Nguyễn Văn Nghiệp** | Quan trọng | 4 | `API-013` | Chưa thực hiện |
| `API-015` | Đợt 7 | Sprint 5 | Xây dựng endpoint truy vấn cấu hình chính sách csla-ilm-policy và kích hoạt mô phỏng nén Cold cho kiểm thử Demo | **Nguyễn Văn Nghiệp** | Quan trọng | 3 | `API-006`, `INF-007` | Chưa thực hiện |
| `API-016` | Đợt 7 | Sprint 5 | Xây dựng KafkaLagCollector kết nối Kafka Admin API đọc offset hiện tại để tính Queue Backlog & tốc độ tiếp nhận | **Vũ Anh Minh** | Bắt buộc | 4 | `API-006`, `STR-004`, `STR-014` | Chưa thực hiện |
| `API-017` | Đợt 7 | Sprint 5 | Xây dựng StorageHealthCollector đọc dung lượng đĩa/shard từ Elasticsearch Stats API và bộ đếm lỗi parse/DLQ từ Redis | **Vũ Anh Minh** | Bắt buộc | 4 | `API-006`, `STR-016`, `STR-017` | Chưa thực hiện |
| `API-018` | Đợt 7 | Sprint 5 | Hoàn thiện endpoint GET /api/v1/observability/metrics kèm logic cảnh báo sức khỏe khi đĩa >= 80% hoặc nghẽn backlog | **Vũ Anh Minh** | Bắt buộc | 4 | `API-016`, `API-017` | Chưa thực hiện |
| `API-019` | Đợt 9 | Sprint 6 | Phối hợp kiểm thử phân quyền RBAC 3 vai trò (TC-F09), chỉ số Observability (TC-F08) và hiệu quả Redis Cache dưới tải cao | **Vũ Anh Minh** | Bắt buộc | 3 | `INF-012`, `API-018` | Chưa thực hiện |

---

## Đặc tả Chi tiết Từng Công việc ( Phục vụ Giao việc cho Agent )

### `API-001` — Thiết kế kiến trúc kết hợp EDA & Microservices, mô hình 4+1 Views, đánh giá ATAM & đặc tả 8 API cốt lõi
- **User Story:** `CSLA-01-US-001` | **Mô-đun:** Đặc tả Kiến trúc 4+1 Views & API | **Loại công việc:** Kiến trúc & Đặc tả API
- **Người phụ trách:** **Vũ Anh Minh** | **Giai đoạn:** `Sprint 1` (`Đợt 0`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `2`
- **Ánh xạ Báo cáo:** Chương 3, Chương 4, Phụ lục C (Bảng PL.1)
- **Task tiên quyết (Depends on):** Không (có thể thực hiện độc lập)
- **Mở khóa cho (Unlocks):** `INF-002`
- **Tệp mục tiêu dự kiến:** `docs/Báo cáo KTVTKPM.docx`
- **Kết quả kỳ vọng (Definition of Done):** Hoàn thiện quyết định kiến trúc ADR-01..04, phân tích đánh đổi ATAM và danh mục hợp đồng API tại Bảng PL.1
- **Cổng kiểm chứng (Verification Gate):** `Đã nghiệm thu trong Báo cáo Chương 3, 4 & Phụ lục C`
- **Ghi chú:** Đã hoàn thành trong Báo cáo KTVTKPM.docx

### `API-002` — Khởi tạo apps/api-service (NestJS Modular 3 lớp), cấu hình ValidationPipe, Winston Logger & Singleton Clients
- **User Story:** `CSLA-01-US-001` | **Mô-đun:** Khung Dịch vụ Backend (api-service) | **Loại công việc:** Phát triển Backend API
- **Người phụ trách:** **Vũ Anh Minh** | **Giai đoạn:** `Sprint 2` (`Đợt 3`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** ADR-01; Mục 3.2.2, Mục 3.4.3b, Bảng 3.14
- **Task tiên quyết (Depends on):** `STR-001`, `INF-005`
- **Mở khóa cho (Unlocks):** `API-003`
- **Tệp mục tiêu dự kiến:** `apps/api-service/package.json`, `apps/api-service/src/main.ts`, `apps/api-service/src/app.module.ts`
- **Kết quả kỳ vọng (Definition of Done):** Thiết lập tiền tố /api/v1, quản lý kết nối tập trung tới PostgreSQL, Redis, Elasticsearch và Kafka Admin kèm healthcheck
- **Cổng kiểm chứng (Verification Gate):** `npm run build --workspace=apps/api-service`
- **Ghi chú:** Đầu mối phục vụ duy nhất cho Web Dashboard qua Nginx

### `API-003` — Thiết kế schema.prisma & chạy migration khởi tạo 6 bảng quản trị (users, roles, alert_rules, incidents, daily_reports, audit_logs)
- **User Story:** `CSLA-06-US-001` | **Mô-đun:** CSDL Quản trị PostgreSQL (Prisma) | **Loại công việc:** Thiết kế & Quản trị CSDL
- **Người phụ trách:** **Dương Việt Nam** | **Giai đoạn:** `Sprint 2` (`Đợt 3`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `4`
- **Ánh xạ Báo cáo:** Mục 3.5.1, Mục 3.5.2 (Bảng 3.9)
- **Task tiên quyết (Depends on):** `API-002`, `WEB-001`
- **Mở khóa cho (Unlocks):** `API-004`
- **Tệp mục tiêu dự kiến:** `apps/api-service/prisma/schema.prisma`
- **Kết quả kỳ vọng (Definition of Done):** Khởi tạo chính xác lược đồ, kiểu dữ liệu UUID/JSONB/BIGSERIAL và khóa ngoại đúng Bảng 3.9 trên PostgreSQL 16
- **Cổng kiểm chứng (Verification Gate):** `npx prisma db push --schema=apps/api-service/prisma/schema.prisma`
- **Ghi chú:** Tách biệt 100% khỏi kho dữ liệu log Elasticsearch

### `API-004` — Viết prisma/seed.ts tạo 3 vai trò RBAC, 3 tài khoản mẫu (admin, engineer, manager) & bộ quy tắc cảnh báo mặc định
- **User Story:** `CSLA-06-US-001` | **Mô-đun:** Khởi tạo Dữ liệu Mẫu (Database Seed) | **Loại công việc:** Thiết kế & Quản trị CSDL
- **Người phụ trách:** **Dương Việt Nam** | **Giai đoạn:** `Sprint 2` (`Đợt 3`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `2`
- **Ánh xạ Báo cáo:** FR-09, NFR-08; Mục 5.1.2, Phụ lục B
- **Task tiên quyết (Depends on):** `API-003`
- **Mở khóa cho (Unlocks):** `STR-003`, `API-005`
- **Tệp mục tiêu dự kiến:** `apps/api-service/prisma/seed.ts`
- **Kết quả kỳ vọng (Definition of Done):** Băm mật khẩu bcrypt khớp tuyệt đối Mục 5.1.2 (Admin@2026!, Eng@2026!, Mgr@2026!) và tạo sẵn rule bắt lỗi FATAL/CRITICAL/5xx
- **Cổng kiểm chứng (Verification Gate):** `npm run seed --workspace=apps/api-service`
- **Ghi chú:** Tự động chạy seed khi khởi động container api-service

### `API-005` — Xây dựng AuthModule với POST /api/v1/auth/login đối chiếu bcrypt và cấp phát Bearer JWT chứa thông tin vai trò
- **User Story:** `CSLA-06-US-002` | **Mô-đun:** Xác thực Đăng nhập Stateless JWT | **Loại công việc:** Bảo mật & Phân quyền
- **Người phụ trách:** **Vũ Anh Minh** | **Giai đoạn:** `Sprint 4` (`Đợt 5`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `4`
- **Ánh xạ Báo cáo:** FR-09, NFR-08; Bảng PL.1
- **Task tiên quyết (Depends on):** `API-004`
- **Mở khóa cho (Unlocks):** `API-006`
- **Tệp mục tiêu dự kiến:** `apps/api-service/src/auth/auth.controller.ts`, `apps/api-service/src/auth/auth.service.ts`
- **Kết quả kỳ vọng (Definition of Done):** Trả token JWT hợp lệ kèm hồ sơ người dùng & danh sách permissions JSONB phục vụ điều hướng trên Web Dashboard
- **Cổng kiểm chứng (Verification Gate):** `POST /api/v1/auth/login với admin/Admin@2026! trả HTTP 200 + JWT`
- **Ghi chú:** Endpoint công khai duy nhất tại Bảng PL.1

### `API-006` — Xây dựng JwtAuthGuard & RolesGuard kiểm soát chặt quyền truy cập cho từng endpoint theo ma trận Bảng PL.1
- **User Story:** `CSLA-06-US-002` | **Mô-đun:** Phân quyền RBAC 3 Vai trò (Guards) | **Loại công việc:** Bảo mật & Phân quyền
- **Người phụ trách:** **Vũ Anh Minh** | **Giai đoạn:** `Sprint 4` (`Đợt 5`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `4`
- **Ánh xạ Báo cáo:** FR-09, NFR-08; Hình 3.7, Bảng PL.1, TC-F09
- **Task tiên quyết (Depends on):** `API-005`
- **Mở khóa cho (Unlocks):** `API-007`, `API-008`, `API-010`, `API-012`, `API-015`, `API-016`, `API-017`, `WEB-003`
- **Tệp mục tiêu dự kiến:** `apps/api-service/src/auth/jwt-auth.guard.ts`, `apps/api-service/src/auth/roles.guard.ts`
- **Kết quả kỳ vọng (Definition of Done):** Chặn yêu cầu không có token (HTTP 401) và từ chối vai trò không đủ quyền như Manager gọi tạo rule/tìm log (HTTP 403)
- **Cổng kiểm chứng (Verification Gate):** `Gọi API không token trả 401; sai vai trò trả 403`
- **Ghi chú:** Áp dụng chiến thuật Authentication & Authorization Actor

### `API-007` — Xây dựng AuditService tự động ghi vết vào bảng audit_logs cho các thao tác đăng nhập & thay đổi quy tắc quản trị
- **User Story:** `CSLA-06-US-002` | **Mô-đun:** Nhật ký Kiểm toán (Audit Logging) | **Loại công việc:** Bảo mật & Kiểm toán
- **Người phụ trách:** **Vũ Anh Minh** | **Giai đoạn:** `Sprint 4` (`Đợt 5`) | **Độ ưu tiên:** `Quan trọng` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** BG-05, NFR-08; Bảng 3.5, Bảng 3.9
- **Task tiên quyết (Depends on):** `API-006`
- **Mở khóa cho (Unlocks):** `API-011`
- **Tệp mục tiêu dự kiến:** `apps/api-service/src/audit/audit.service.ts`
- **Kết quả kỳ vọng (Definition of Done):** Lưu đầy đủ user_id, action, target_resource, ip_address và created_at phục vụ truy xuất trách nhiệm nội bộ
- **Cổng kiểm chứng (Verification Gate):** `Kiểm tra bản ghi mới sinh ra trong bảng audit_logs`
- **Ghi chú:** Đảm bảo tính toàn vẹn kiểm toán trên PostgreSQL

### `API-008` — Xây dựng POST /api/v1/logs/search biên dịch Elasticsearch Query DSL đa chiều kèm date_histogram aggregation
- **User Story:** `CSLA-07-US-001` | **Mô-đun:** API Tìm kiếm Toàn văn & Histogram | **Loại công việc:** Phát triển API Tra cứu
- **Người phụ trách:** **Dương Việt Nam** | **Giai đoạn:** `Sprint 4` (`Đợt 5`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `4`
- **Ánh xạ Báo cáo:** FR-06, NFR-02; Hình 3.7, Bảng PL.1, TC-F06
- **Task tiên quyết (Depends on):** `API-006`, `STR-017`
- **Mở khóa cho (Unlocks):** `API-009`
- **Tệp mục tiêu dự kiến:** `apps/api-service/src/logs/logs.controller.ts`, `apps/api-service/src/logs/logs.service.ts`
- **Kết quả kỳ vọng (Definition of Done):** Hỗ trợ tìm từ khóa toàn văn trên message, lọc chính xác theo host, service_name, severity, trace_id, khung giờ & phân trang
- **Cổng kiểm chứng (Verification Gate):** `POST /api/v1/logs/search trả hits + histogram`
- **Ghi chú:** Trả đồng thời danh sách bản ghi và chuỗi dữ liệu biểu đồ

### `API-009` — Tích hợp cơ chế kiểm tra Cache Hit / Cache Miss trên Redis (SETEX search:{query_hash} 30) cho API tìm kiếm
- **User Story:** `CSLA-07-US-001` | **Mô-đun:** Bộ đệm Tìm kiếm Redis Cache (TTL 30s) | **Loại công việc:** Tối ưu Hiệu năng API
- **Người phụ trách:** **Dương Việt Nam** | **Giai đoạn:** `Sprint 4` (`Đợt 5`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** NFR-02, ADR-04; Hình 3.7, TC-NFR04
- **Task tiên quyết (Depends on):** `API-008`
- **Mở khóa cho (Unlocks):** `WEB-004`
- **Tệp mục tiêu dự kiến:** `apps/api-service/src/logs/logs.service.ts`
- **Kết quả kỳ vọng (Definition of Done):** Giảm tải truy vấn lặp lên Elasticsearch, giữ thời gian phản hồi p95 <= 3 giây khi 50 người dùng tìm kiếm đồng thời
- **Cổng kiểm chứng (Verification Gate):** `Gọi lặp POST /api/v1/logs/search xác nhận Redis key search:* TTL 30s`
- **Ghi chú:** Khớp chính xác luồng alt [Cache Hit/Miss] Hình 3.7

### `API-010` — Xây dựng GET /api/v1/incidents (lọc/phân trang) và PATCH /api/v1/incidents/:id/status cập nhật tiến độ xử lý
- **User Story:** `CSLA-07-US-003` | **Mô-đun:** API Quản lý Danh sách Sự cố (Incidents) | **Loại công việc:** Phát triển Backend API
- **Người phụ trách:** **Nguyễn Trung Hiếu** | **Giai đoạn:** `Sprint 4` (`Đợt 5`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** FR-03, FR-04; Bảng 3.9, Bảng PL.1
- **Task tiên quyết (Depends on):** `API-006`, `STR-006`
- **Mở khóa cho (Unlocks):** `WEB-006`
- **Tệp mục tiêu dự kiến:** `apps/api-service/src/incidents/incidents.controller.ts`, `apps/api-service/src/incidents/incidents.service.ts`
- **Kết quả kỳ vọng (Definition of Done):** Trả danh sách sự cố kèm tên quy tắc, host, service, số lần gom nhóm khử trùng lặp incident_count và trạng thái hiện tại
- **Cổng kiểm chứng (Verification Gate):** `GET /api/v1/incidents trả danh sách sự cố kèm incident_count`
- **Ghi chú:** Cho phép cả 3 vai trò xem danh sách sự cố theo Bảng PL.1

### `API-011` — Xây dựng GET/POST /api/v1/alert-rules & PUT /api/v1/alert-rules/:id kèm phát sự kiện Redis Pub/Sub rules:updated
- **User Story:** `CSLA-04-US-003` | **Mô-đun:** API Quản trị Quy tắc Cảnh báo Động | **Loại công việc:** Phát triển Backend API
- **Người phụ trách:** **Nguyễn Trung Hiếu** | **Giai đoạn:** `Sprint 5` (`Đợt 7`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** FR-09, NFR-07; Bảng PL.1, TC-F09
- **Task tiên quyết (Depends on):** `API-007`
- **Mở khóa cho (Unlocks):** `STR-010`
- **Tệp mục tiêu dự kiến:** `apps/api-service/src/rules/rules.controller.ts`, `apps/api-service/src/rules/rules.service.ts`
- **Kết quả kỳ vọng (Definition of Done):** Lưu cấu hình quy tắc vào PostgreSQL, ghi audit_logs và kích hoạt alert-service cập nhật nóng trên RAM (0s downtime)
- **Cổng kiểm chứng (Verification Gate):** `POST/PUT /api/v1/alert-rules lưu PG + publish rules:updated`
- **Ghi chú:** Chỉ cho phép vai trò Admin và SRE/Dev thao tác

### `API-012` — Xây dựng BatchReportCronService chạy tổng hợp thống kê ngày độc lập trên Elasticsearch (0% chạm DB nghiệp vụ)
- **User Story:** `CSLA-08-US-001` | **Mô-đun:** Tiến trình Cron Báo cáo Ngày (01:00 AM) | **Loại công việc:** Xử lý Lô (Cold Path Batch)
- **Người phụ trách:** **Nguyễn Văn Nghiệp** | **Giai đoạn:** `Sprint 5` (`Đợt 7`) | **Độ ưu tiên:** `Quan trọng` | **Story Point:** `4`
- **Ánh xạ Báo cáo:** FR-07, NFR-02, NFR-03; QAS-04, TC-NFR03
- **Task tiên quyết (Depends on):** `API-006`, `STR-017`
- **Mở khóa cho (Unlocks):** `API-013`
- **Tệp mục tiêu dự kiến:** `apps/api-service/src/reports/batch-report.service.ts`
- **Kết quả kỳ vọng (Definition of Done):** Quét chỉ mục log, tính tổng bản ghi, tỷ lệ lỗi theo dịch vụ, Top 10 mã lỗi và chỉ số cam kết SLA %; hỗ trợ trigger ngay khi Demo
- **Cổng kiểm chứng (Verification Gate):** `Trigger tổng hợp báo cáo ngày đọc độc lập từ Elasticsearch`
- **Ghi chú:** Tách biệt hoàn toàn khỏi CSDL giao dịch kinh doanh

### `API-013` — Hiện thực module sinh tệp báo cáo vận hành chuẩn định dạng PDF và Excel (.xlsx) kèm gửi thông báo email
- **User Story:** `CSLA-08-US-002` | **Mô-đun:** Bộ Kết xuất Báo cáo PDF & Excel | **Loại công việc:** Xử lý Lô & Xuất Tệp
- **Người phụ trách:** **Nguyễn Văn Nghiệp** | **Giai đoạn:** `Sprint 5` (`Đợt 7`) | **Độ ưu tiên:** `Quan trọng` | **Story Point:** `4`
- **Ánh xạ Báo cáo:** FR-07; Mục 1.5, Bảng 3.9, TC-F07
- **Task tiên quyết (Depends on):** `API-012`
- **Mở khóa cho (Unlocks):** `API-014`
- **Tệp mục tiêu dự kiến:** `apps/api-service/src/reports/report-exporter.service.ts`
- **Kết quả kỳ vọng (Definition of Done):** Xuất bảng biểu thống kê rõ nét chứa SLA %, tổng lượng log, phân bổ mức lỗi, Top 10 lỗi và lưu đường dẫn vào daily_reports
- **Cổng kiểm chứng (Verification Gate):** `Sinh thành công tệp báo cáo PDF và Excel (.xlsx)`
- **Ghi chú:** Đảm bảo hoàn tất nhanh chóng trước mốc 07:00 sáng

### `API-014` — Xây dựng GET /api/v1/reports/daily và GET /api/v1/reports/:id/export?format=pdf|xlsx phục vụ 3 vai trò RBAC
- **User Story:** `CSLA-08-US-002` | **Mô-đun:** API Tra cứu & Tải Báo cáo Vận hành | **Loại công việc:** Phát triển Backend API
- **Người phụ trách:** **Nguyễn Văn Nghiệp** | **Giai đoạn:** `Sprint 5` (`Đợt 7`) | **Độ ưu tiên:** `Quan trọng` | **Story Point:** `4`
- **Ánh xạ Báo cáo:** FR-07; Bảng PL.1, Hình 5.4, TC-F07
- **Task tiên quyết (Depends on):** `API-013`
- **Mở khóa cho (Unlocks):** `WEB-009`
- **Tệp mục tiêu dự kiến:** `apps/api-service/src/reports/reports.controller.ts`
- **Kết quả kỳ vọng (Definition of Done):** Trả danh sách lịch sử báo cáo ngày/tuần và truyền stream tải tệp PDF hoặc Excel trực tiếp về trình duyệt người dùng
- **Cổng kiểm chứng (Verification Gate):** `GET /api/v1/reports/daily & GET /api/v1/reports/:id/export?format=pdf|xlsx`
- **Ghi chú:** Phục vụ trực tiếp vai trò IT Manager và Admin

### `API-015` — Xây dựng endpoint truy vấn cấu hình chính sách csla-ilm-policy và kích hoạt mô phỏng nén Cold cho kiểm thử Demo
- **User Story:** `CSLA-05-US-002` | **Mô-đun:** API Giám sát & Mô phỏng Vòng đời ILM | **Loại công việc:** Quản lý Lưu trữ ILM
- **Người phụ trách:** **Nguyễn Văn Nghiệp** | **Giai đoạn:** `Sprint 5` (`Đợt 7`) | **Độ ưu tiên:** `Quan trọng` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** FR-05, NFR-07; Bảng 3.11, TC-F05, TC-NFR06
- **Task tiên quyết (Depends on):** `API-006`, `INF-007`
- **Mở khóa cho (Unlocks):** `WEB-008`
- **Tệp mục tiêu dự kiến:** `apps/api-service/src/ilm/ilm.controller.ts`, `apps/api-service/src/ilm/ilm.service.ts`
- **Kết quả kỳ vọng (Definition of Done):** Trả thông tin chi tiết 4 tầng Hot/Warm/Cold/Delete cùng thống kê dung lượng shard trước và sau nén best_compression
- **Cổng kiểm chứng (Verification Gate):** `GET /api/v1/ilm/status trả cấu hình 4 tầng & thống kê nén`
- **Ghi chú:** Giải quyết bài toán tua nhanh kiểm chứng mốc 30–90 ngày

### `API-016` — Xây dựng KafkaLagCollector kết nối Kafka Admin API đọc offset hiện tại để tính Queue Backlog & tốc độ tiếp nhận
- **User Story:** `CSLA-09-US-001` | **Mô-đun:** Bộ Thu thập Kafka Consumer Lag | **Loại công việc:** Pipeline Observability
- **Người phụ trách:** **Vũ Anh Minh** | **Giai đoạn:** `Sprint 5` (`Đợt 7`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `4`
- **Ánh xạ Báo cáo:** FR-08, NFR-06; QAS-05, Bảng 3.6
- **Task tiên quyết (Depends on):** `API-006`, `STR-004`, `STR-014`
- **Mở khóa cho (Unlocks):** `API-018`
- **Tệp mục tiêu dự kiến:** `apps/api-service/src/observability/kafka-lag.collector.ts`
- **Kết quả kỳ vọng (Definition of Done):** Đo chính xác độ trễ hàng đợi (Consumer Lag) của cả hai luồng Hot Path và Cold Path cùng lưu lượng events/min theo thời gian thực
- **Cổng kiểm chứng (Verification Gate):** `Đọc chính xác Kafka Consumer Lag (Queue Backlog) & events/min`
- **Ghi chú:** Chỉ số quan trọng nhất để quan sát khả năng hấp thụ bão log

### `API-017` — Xây dựng StorageHealthCollector đọc dung lượng đĩa/shard từ Elasticsearch Stats API và bộ đếm lỗi parse/DLQ từ Redis
- **User Story:** `CSLA-09-US-001` | **Mô-đun:** Bộ Thu thập Sức khỏe Kho ES & DLQ | **Loại công việc:** Pipeline Observability
- **Người phụ trách:** **Vũ Anh Minh** | **Giai đoạn:** `Sprint 5` (`Đợt 7`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `4`
- **Ánh xạ Báo cáo:** FR-08, NFR-06; QAS-05, TC-NFR05
- **Task tiên quyết (Depends on):** `API-006`, `STR-016`, `STR-017`
- **Mở khóa cho (Unlocks):** `API-018`
- **Tệp mục tiêu dự kiến:** `apps/api-service/src/observability/storage-health.collector.ts`
- **Kết quả kỳ vọng (Definition of Done):** Tổng hợp % ổ cứng lưu trữ, tổng số bản ghi hợp lệ, số lượng bản ghi bị đẩy vào DLQ, tỷ lệ lỗi parse (%) và trạng thái các node
- **Cổng kiểm chứng (Verification Gate):** `Đọc dung lượng đĩa ES, tổng log sạch & bộ đếm DLQ`
- **Ghi chú:** Phát hiện sớm khi ứng dụng nguồn đổi định dạng log lạ

### `API-018` — Hoàn thiện endpoint GET /api/v1/observability/metrics kèm logic cảnh báo sức khỏe khi đĩa >= 80% hoặc nghẽn backlog
- **User Story:** `CSLA-09-US-001` | **Mô-đun:** API Chỉ số Giám sát Nội tại (<= 10s) | **Loại công việc:** Pipeline Observability
- **Người phụ trách:** **Vũ Anh Minh** | **Giai đoạn:** `Sprint 5` (`Đợt 7`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `4`
- **Ánh xạ Báo cáo:** FR-08, NFR-06; Bảng PL.1, TC-F08
- **Task tiên quyết (Depends on):** `API-016`, `API-017`
- **Mở khóa cho (Unlocks):** `INF-011`, `API-019`, `WEB-007`
- **Tệp mục tiêu dự kiến:** `apps/api-service/src/observability/observability.controller.ts`
- **Kết quả kỳ vọng (Definition of Done):** Cung cấp JSON tổng hợp toàn bộ chỉ số sức khỏe đường ống với độ tươi <= 10 giây cho trang Observability trên Web Dashboard
- **Cổng kiểm chứng (Verification Gate):** `GET /api/v1/observability/metrics phản hồi đầy đủ JSON <= 10s`
- **Ghi chú:** Bảo vệ bằng RolesGuard (chỉ Admin và SRE/Dev)

### `API-019` — Phối hợp kiểm thử phân quyền RBAC 3 vai trò (TC-F09), chỉ số Observability (TC-F08) và hiệu quả Redis Cache dưới tải cao
- **User Story:** `CSLA-09-US-003` | **Mô-đun:** Kiểm chứng Bảo mật API & Hiệu năng Cache | **Loại công việc:** Kiểm thử & Tinh chỉnh API
- **Người phụ trách:** **Vũ Anh Minh** | **Giai đoạn:** `Sprint 6` (`Đợt 9`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** TC-F08, TC-F09, TC-NFR04
- **Task tiên quyết (Depends on):** `INF-012`, `API-018`
- **Mở khóa cho (Unlocks):** `INF-013`
- **Tệp mục tiêu dự kiến:** `apps/api-service/src/app.module.ts`
- **Kết quả kỳ vọng (Definition of Done):** Đảm bảo mọi API trả mã HTTP chuẩn xác, không rò rỉ dữ liệu nhạy cảm và duy trì độ trễ thấp ổn định suốt buổi Demo
- **Cổng kiểm chứng (Verification Gate):** `Kiểm tra toàn bộ 8 endpoints Phụ lục C đúng RBAC & Cache 30s`
- **Ghi chú:** Rà soát toàn bộ 8 endpoints tại Phụ lục C
