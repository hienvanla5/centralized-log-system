# STATE.md — Bảng Điều Khiển Trạng Thái Lộ Trình Triển Khai Demo CSLA

> **Vai trò của file này:** Là nguồn sự thật duy nhất (Single Source of Truth) kiểm soát tiến độ thi công mã nguồn giữa **La Văn Hiến** và Coding Agent.
> **Quy tắc bắt buộc cho Agent:** Trước khi code bất kỳ task nào, phải đọc file này để kiểm tra task tiên quyết (`Depends on`). Khi bắt đầu một task, đổi trạng thái sang `[-] Đang thực hiện`; sau khi chạy PASS cổng kiểm chứng, đổi sang `[x] Hoàn thành`, cập nhật bảng tiến độ và chạy script đồng bộ Excel.

## 1. Trạng thái Hiện tại (Current Snapshot)

- **Đề tài:** Hệ thống phân tích log máy chủ tập trung (CSLA — Mã đề tài: `78219`)
- **Sinh viên thực hiện:** **La Văn Hiến** (`[Điền Mã SV]` — Lớp Kỹ thuật phần mềm K22B)
- **Giai đoạn đang mở:** `Hoàn tất toàn bộ 10 Đợt (100%)`
- **Tổng tiến độ:** **`64 / 64 Tasks`** (`100.0%`) | **`200 / 200 Story Points`** (`100.0%`)
- **Cập nhật lần cuối:** `2026-12-13 10:13`

### Tiến độ theo 4 Phân hệ Kỹ thuật

| Phân hệ công việc (Sheet) | Tổng Task | Hoàn thành | Đang làm | Chưa làm | Story Point (Xong / Tổng) | Tiến độ (%) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Tasks - Infra & Testing** | 18 | 18 | 0 | 0 | `49 / 49 SP` | 100.0% |
| **Tasks - Stream & Worker** | 18 | 18 | 0 | 0 | `59 / 59 SP` | 100.0% |
| **Tasks - API & Storage** | 19 | 19 | 0 | 0 | `65 / 65 SP` | 100.0% |
| **Tasks - Web Dashboard** | 9 | 9 | 0 | 0 | `27 / 27 SP` | 100.0% |

---

## 2. Hàng đợi Task Sẵn sàng Thực thi Ngay (Next Unblocked Tasks)

Các task dưới đây đã thỏa mãn **100% điều kiện tiên quyết** và có thể giao cho Agent thực hiện ngay lập tức:

| Mã Task | Đợt | Tên công việc | Phụ trách | SP | Mở khóa tiếp cho |
| :---: | :-: | :--- | :---: | :-: | :--- |
| *(Trống)* | - | Toàn bộ 64/64 Tasks đã hoàn thành! | La Văn Hiến | 0 | Sẵn sàng bảo vệ |

---

## 3. Danh sách Kiểm soát Toàn bộ 64 Tasks Theo Lộ Trình 10 Đợt

Quy ước ký hiệu trạng thái chuẩn (tương thích script đồng bộ Excel):
- `[x]` = `Hoàn thành`
- `[-]` = `Đang thực hiện`
- `[ ]` = `Chưa thực hiện`

### Đợt 0 (Sprint 1 — Đã hoàn tất)
*Chuẩn hóa đặc tả kiến trúc, CSDL, giao diện & ma trận kiểm thử từ Báo cáo*

- [x] **INF-001** | Chuẩn hóa cấu hình hạ tầng Demo Docker Compose (Bảng 3.8) & thiết kế ma trận 15 kịch bản kiểm thử Chương 5 | `SP:2` | `Owner:La Văn Hiến` | `Deps:None`
- [x] **STR-002** | Đặc tả quy trình phát hiện sự cố tức thời Hot Path (<= 30s), khử trùng lặp Redis & thông báo Telegram | `SP:2` | `Owner:La Văn Hiến` | `Deps:None`
- [x] **STR-012** | Đặc tả hệ thống FR/NFR, Cây giá trị Utility Tree, 5 kịch bản QAS và quy tắc chuẩn hóa/vòng đời dữ liệu Cold Path | `SP:2` | `Owner:La Văn Hiến` | `Deps:None`
- [x] **API-001** | Thiết kế kiến trúc kết hợp EDA & Microservices, mô hình 4+1 Views, đánh giá ATAM & đặc tả 8 API cốt lõi | `SP:2` | `Owner:La Văn Hiến` | `Deps:None`
- [x] **WEB-001** | Thiết kế lược đồ CSDL (Bảng 3.9, 3.10), nguyên lý SOLID/GoF Patterns & đặc tả 6 màn hình Web Dashboard (Bảng 3.12) | `SP:2` | `Owner:La Văn Hiến` | `Deps:None`

### Đợt 1 (Sprint 2A — Nền tảng gốc)
*Khởi tạo Monorepo TypeScript & gói dùng chung @csla/shared (DTOs + PII Masking)*

- [x] **INF-002** | Khởi tạo cấu trúc Monorepo TypeScript (package.json workspaces, tsconfig.base.json, .gitignore, README.md) | `SP:3` | `Owner:La Văn Hiến` | `Deps:API-001, INF-001`
- [x] **STR-001** | Xây dựng gói shared/dtos định nghĩa RawLogEvent, NormalizedLogDocument (Bảng 3.10) & hằng số Kafka Topics | `SP:3` | `Owner:La Văn Hiến` | `Deps:INF-002, STR-012`
- [x] **STR-013** | Xây dựng PiiMasker trong shared/masking dùng Regex tuyến tính che 100% password, token, email, SĐT thành *** | `SP:3` | `Owner:La Văn Hiến` | `Deps:STR-001`

### Đợt 2 (Sprint 2B — Hạ tầng Docker)
*Dựng Docker Compose (~5GB RAM), Kafka KRaft, ES 8.x + ILM, Postgres 16, Redis 7 & Fluent Bit*

- [x] **INF-003** | Thiết kế docker-compose.yml tổng thể kèm healthcheck, mạng nội bộ csla-net & giới hạn cứng RAM (~5 GB) | `SP:3` | `Owner:La Văn Hiến` | `Deps:INF-001, INF-002`
- [x] **INF-004** | Cấu hình Apache Kafka 3.7 chế độ KRaft (không ZooKeeper), dual-listener (9092/29092) & khởi tạo topics | `SP:3` | `Owner:La Văn Hiến` | `Deps:INF-003`
- [x] **INF-005** | Cấu hình containers Elasticsearch 8.x (Heap 1GB), PostgreSQL 16, Redis 7 kèm volumes & tệp .env.example | `SP:3` | `Owner:La Văn Hiến` | `Deps:INF-003`
- [x] **INF-006** | Cấu hình Fluent Bit (fluent-bit.conf, parsers.conf) bật đệm đĩa cục bộ <= 500 MB & giới hạn RAM <= 150 MB | `SP:3` | `Owner:La Văn Hiến` | `Deps:INF-004`
- [x] **INF-007** | Viết script init-es-ilm.sh tự động nạp chính sách Elasticsearch ILM 4 tầng & Index Template logs-* | `SP:3` | `Owner:La Văn Hiến` | `Deps:INF-005, STR-012`

### Đợt 3 (Sprint 2C — Khung App & CSDL)
*Khởi tạo khung api-service, Prisma 6 bảng + Seed 3 vai trò RBAC & khung web-dashboard*

- [x] **API-002** | Khởi tạo apps/api-service (NestJS Modular 3 lớp), cấu hình ValidationPipe, Winston Logger & Singleton Clients | `SP:3` | `Owner:La Văn Hiến` | `Deps:STR-001, INF-005`
- [x] **API-003** | Thiết kế schema.prisma & chạy migration khởi tạo 6 bảng quản trị (users, roles, alert_rules, incidents, daily_reports, audit_logs) | `SP:4` | `Owner:La Văn Hiến` | `Deps:API-002, WEB-001`
- [x] **API-004** | Viết prisma/seed.ts tạo 3 vai trò RBAC, 3 tài khoản mẫu (admin, engineer, manager) & bộ quy tắc cảnh báo mặc định | `SP:2` | `Owner:La Văn Hiến` | `Deps:API-003`
- [x] **WEB-002** | Khởi tạo apps/web-dashboard (React 18 + TypeScript + Vite + TailwindCSS + Recharts), Axios Client & Sidebar RBAC | `SP:3` | `Owner:La Văn Hiến` | `Deps:INF-002, WEB-001`

### Đợt 4 (Sprint 3 — Luồng Dữ liệu Lõi)
*Phát triển song song: log-generator (100k/phút), Hot Path (alert-service) & Cold Path (log-worker-service)*

- [x] **INF-008** | Xây dựng khung CLI apps/log-generator (TypeScript) sinh mẫu log đa định dạng cho 100–500 máy chủ giả lập | `SP:3` | `Owner:La Văn Hiến` | `Deps:STR-001, INF-004`
- [x] **INF-009** | Hiện thực chế độ bắn bão log tốc độ cao (--rate=100000) dùng Kafka batching & khóa phân vùng service:host | `SP:3` | `Owner:La Văn Hiến` | `Deps:INF-008`
- [x] **INF-010** | Bổ sung các cờ kịch bản kiểm thử chuyên biệt: --fatal-burst, --pii-sample, --malformed-rate & --mode=file | `SP:2` | `Owner:La Văn Hiến` | `Deps:INF-006, INF-009`
- [x] **STR-003** | Khởi tạo dịch vụ NestJS apps/alert-service theo cấu trúc Modular 3 lớp, kết nối Prisma, Redis & Winston Logger | `SP:3` | `Owner:La Văn Hiến` | `Deps:STR-001, STR-002, API-004`
- [x] **STR-004** | Xây dựng HotPathKafkaConsumer đọc trực tiếp topic raw-logs trên RAM theo Consumer Group độc lập | `SP:3` | `Owner:La Văn Hiến` | `Deps:STR-003, INF-004`
- [x] **STR-005** | Xây dựng RuleEngineService lưu cache alert_rules trên RAM, khớp lỗi FATAL/CRITICAL & ngưỡng tần suất HTTP 5xx | `SP:4` | `Owner:La Văn Hiến` | `Deps:STR-004`
- [x] **STR-006** | Hiện thực khóa nguyên tử Redis (SET incident:{hash} 1 NX EX 60) & gom nhóm biến đếm incident_count trên PG | `SP:4` | `Owner:La Văn Hiến` | `Deps:STR-005`
- [x] **STR-007** | Thiết kế interface INotificationChannel (Strategy & Adapter Pattern) kèm cơ chế fallback khi lỗi kênh chính | `SP:3` | `Owner:La Văn Hiến` | `Deps:STR-006`
- [x] **STR-008** | Xây dựng TelegramChannel gọi HTTPS Telegram Bot API gửi tin nhắn khẩn kèm độ trễ & liên kết Deep-link | `SP:4` | `Owner:La Văn Hiến` | `Deps:STR-007`
- [x] **STR-009** | Xây dựng EmailChannel (Nodemailer SMTP qua biến môi trường .env) gửi thông báo sự cố chi tiết | `SP:3` | `Owner:La Văn Hiến` | `Deps:STR-007`
- [x] **STR-014** | Khởi tạo apps/log-worker-service & cấu hình Kafka Consumer Group tối ưu thời gian Failover <= 15 giây | `SP:3` | `Owner:La Văn Hiến` | `Deps:STR-013, INF-004`
- [x] **STR-015** | Hiện thực ILogParser & ParserFactory (Factory Method + Strategy) giải mã JSON, Nginx, Syslog & Multiline | `SP:4` | `Owner:La Văn Hiến` | `Deps:STR-014`
- [x] **STR-016** | Định tuyến 100% dòng log sai định dạng cú pháp sang Kafka topic dead-letter-queue & tăng biến đếm lỗi Redis | `SP:3` | `Owner:La Văn Hiến` | `Deps:STR-015`
- [x] **STR-017** | Xây dựng ElasticsearchBulkWriter gom lô (500 bản ghi / 1 giây) đẩy qua HTTP _bulk API vào chỉ mục logs-YYYY.MM.DD | `SP:4` | `Owner:La Văn Hiến` | `Deps:STR-015, INF-007`

### Đợt 5 (Sprint 4A — Tầng API Cốt lõi)
*Xác thực JWT, RBAC 3 vai trò, Audit Log, Tìm kiếm toàn văn + Redis Cache 30s & API Sự cố*

- [x] **API-005** | Xây dựng AuthModule với POST /api/v1/auth/login đối chiếu bcrypt và cấp phát Bearer JWT chứa thông tin vai trò | `SP:4` | `Owner:La Văn Hiến` | `Deps:API-004`
- [x] **API-006** | Xây dựng JwtAuthGuard & RolesGuard kiểm soát chặt quyền truy cập cho từng endpoint theo ma trận Bảng PL.1 | `SP:4` | `Owner:La Văn Hiến` | `Deps:API-005`
- [x] **API-007** | Xây dựng AuditService tự động ghi vết vào bảng audit_logs cho các thao tác đăng nhập & thay đổi quy tắc quản trị | `SP:3` | `Owner:La Văn Hiến` | `Deps:API-006`
- [x] **API-008** | Xây dựng POST /api/v1/logs/search biên dịch Elasticsearch Query DSL đa chiều kèm date_histogram aggregation | `SP:4` | `Owner:La Văn Hiến` | `Deps:API-006, STR-017`
- [x] **API-009** | Tích hợp cơ chế kiểm tra Cache Hit / Cache Miss trên Redis (SETEX search:{query_hash} 30) cho API tìm kiếm | `SP:3` | `Owner:La Văn Hiến` | `Deps:API-008`
- [x] **API-010** | Xây dựng GET /api/v1/incidents (lọc/phân trang) và PATCH /api/v1/incidents/:id/status cập nhật tiến độ xử lý | `SP:3` | `Owner:La Văn Hiến` | `Deps:API-006, STR-006`

### Đợt 6 (Sprint 4B — Giao diện Điều tra)
*Màn hình Login, Log Explorer (Histogram, Stack Trace, Deep-link <= 3 clicks) & Incidents*

- [x] **WEB-003** | Xây dựng trang Đăng nhập (/login), lưu phiên JWT và điều hướng mặc định theo vai trò (Admin, SRE/Dev, Manager) | `SP:3` | `Owner:La Văn Hiến` | `Deps:WEB-002, API-006`
- [x] **WEB-004** | Xây dựng giao diện Tra cứu Log toàn văn (/logs) với thanh tìm kiếm, bộ lọc đa chiều & biểu đồ Timeline Histogram | `SP:4` | `Owner:La Văn Hiến` | `Deps:WEB-003, API-009`
- [x] **WEB-005** | Hiện thực dòng log mở rộng xem JSON/Stack Trace, đọc URL Deep-link từ Telegram & nút 1-click 'Filter by trace_id' | `SP:3` | `Owner:La Văn Hiến` | `Deps:WEB-004, STR-008`
- [x] **WEB-006** | Xây dựng giao diện Danh sách Sự cố (/incidents) hiển thị số lượng log trùng lặp gom nhóm & đổi trạng thái xử lý | `SP:3` | `Owner:La Văn Hiến` | `Deps:WEB-003, API-010`

### Đợt 7 (Sprint 5A — Báo cáo & Giám sát)
*Hot-reload quy tắc 0s downtime, Cron Báo cáo PDF/Excel, ILM API & Pipeline Observability API*

- [x] **STR-010** | Hiện thực subscriber lắng nghe Redis Pub/Sub (rules:updated) trên alert-service để nạp lại rule 0s downtime | `SP:4` | `Owner:La Văn Hiến` | `Deps:STR-005, API-011`
- [x] **API-011** | Xây dựng GET/POST /api/v1/alert-rules & PUT /api/v1/alert-rules/:id kèm phát sự kiện Redis Pub/Sub rules:updated | `SP:3` | `Owner:La Văn Hiến` | `Deps:API-007`
- [x] **API-012** | Xây dựng BatchReportCronService chạy tổng hợp thống kê ngày độc lập trên Elasticsearch (0% chạm DB nghiệp vụ) | `SP:4` | `Owner:La Văn Hiến` | `Deps:API-006, STR-017`
- [x] **API-013** | Hiện thực module sinh tệp báo cáo vận hành chuẩn định dạng PDF và Excel (.xlsx) kèm gửi thông báo email | `SP:4` | `Owner:La Văn Hiến` | `Deps:API-012`
- [x] **API-014** | Xây dựng GET /api/v1/reports/daily và GET /api/v1/reports/:id/export?format=pdf|xlsx phục vụ 3 vai trò RBAC | `SP:4` | `Owner:La Văn Hiến` | `Deps:API-013`
- [x] **API-015** | Xây dựng endpoint truy vấn cấu hình chính sách csla-ilm-policy và kích hoạt mô phỏng nén Cold cho kiểm thử Demo | `SP:3` | `Owner:La Văn Hiến` | `Deps:API-006, INF-007`
- [x] **API-016** | Xây dựng KafkaLagCollector kết nối Kafka Admin API đọc offset hiện tại để tính Queue Backlog & tốc độ tiếp nhận | `SP:4` | `Owner:La Văn Hiến` | `Deps:API-006, STR-004, STR-014`
- [x] **API-017** | Xây dựng StorageHealthCollector đọc dung lượng đĩa/shard từ Elasticsearch Stats API và bộ đếm lỗi parse/DLQ từ Redis | `SP:4` | `Owner:La Văn Hiến` | `Deps:API-006, STR-016, STR-017`
- [x] **API-018** | Hoàn thiện endpoint GET /api/v1/observability/metrics kèm logic cảnh báo sức khỏe khi đĩa >= 80% hoặc nghẽn backlog | `SP:4` | `Owner:La Văn Hiến` | `Deps:API-016, API-017`

### Đợt 8 (Sprint 5B — Đóng gói Toàn hệ thống)
*Giao diện Observability/Rules/Reports, Nginx Reverse Proxy (:3000) & Multi-stage Dockerfiles*

- [x] **INF-011** | Cấu hình Nginx Reverse Proxy (infra/nginx/nginx.conf) mở cổng :3000 & thiết lập Rate Limiting | `SP:3` | `Owner:La Văn Hiến` | `Deps:API-018, WEB-007, WEB-008, WEB-009`
- [x] **INF-012** | Viết Dockerfiles multi-stage (Node 20 Alpine) tối ưu kích thước image cho 3 dịch vụ NestJS, Web & Generator | `SP:2` | `Owner:La Văn Hiến` | `Deps:INF-011, INF-010`
- [x] **WEB-007** | Xây dựng trang Dashboard Tổng quan & Pipeline Observability (/observability) tự động cập nhật mỗi <= 10 giây | `SP:4` | `Owner:La Văn Hiến` | `Deps:WEB-003, API-018`
- [x] **WEB-008** | Xây dựng giao diện Tạo/Sửa/Bật tắt quy tắc cảnh báo động (/rules) và bảng trực quan hóa 4 tầng chính sách ILM | `SP:3` | `Owner:La Văn Hiến` | `Deps:WEB-003, STR-010, API-015`
- [x] **WEB-009** | Xây dựng giao diện Báo cáo Ngày (/reports) hiển thị SLA %, Top dịch vụ/mã lỗi, nút tổng hợp ngay & tải PDF/Excel | `SP:2` | `Owner:La Văn Hiến` | `Deps:WEB-003, API-014`

### Đợt 9 (Sprint 6 — Kiểm thử Chương 5 & Nghiệm thu)
*Tự động đo kiểm TC-F01..09 & TC-NFR01..06, chụp Hình 5.1–5.4, xuất số liệu & diễn tập Demo*

- [x] **INF-013** | Viết script kiểm thử tự động 9 kịch bản chức năng Bảng 5.1 (TC-F01 đến TC-F09) | `SP:3` | `Owner:La Văn Hiến` | `Deps:STR-011, STR-018, API-019`
- [x] **INF-014** | Thực thi đo đạc hiệu năng độ trễ cảnh báo <= 30s (TC-NFR01) & chịu tải 100k/phút + Failover <= 15s (TC-NFR02) | `SP:3` | `Owner:La Văn Hiến` | `Deps:INF-013`
- [x] **INF-015** | Đo cô lập tài nguyên Agent/DB (TC-NFR03), tải 50 tìm kiếm đồng thời p95 <= 3s (TC-NFR04) & 100% DLQ (TC-NFR05) | `SP:3` | `Owner:La Văn Hiến` | `Deps:INF-013`
- [x] **INF-016** | Kiểm chứng tỷ lệ nén ILM >= 60%, Hot-reload 0s downtime, 100% PII masked (TC-NFR06) & xuất báo cáo số liệu | `SP:2` | `Owner:La Văn Hiến` | `Deps:INF-014, INF-015`
- [x] **INF-017** | Chụp bộ ảnh minh chứng Hình 5.1 – 5.4 và điền toàn bộ số đo thực tế vào Bảng 5.1, Bảng 5.2 & Phụ lục D | `SP:2` | `Owner:La Văn Hiến` | `Deps:INF-016`
- [x] **INF-018** | Chạy tích hợp End-to-End toàn hệ thống, đối chiếu 5 kịch bản ATAM & diễn tập kịch bản thuyết trình Demo | `SP:3` | `Owner:La Văn Hiến` | `Deps:INF-017`
- [x] **STR-011** | Thiết lập Bot qua @BotFather, tối ưu độ trễ cảnh báo toàn trình <= 30s dưới bão tải & kiểm chứng TC-F03, TC-F04 | `SP:4` | `Owner:La Văn Hiến` | `Deps:INF-012, STR-010`
- [x] **STR-018** | Tinh chỉnh hiệu năng đọc/ghi song song nhiều phân vùng Kafka và phối hợp kiểm chứng TC-F02, TC-NFR02, TC-NFR05 | `SP:3` | `Owner:La Văn Hiến` | `Deps:INF-012, STR-016, STR-017`
- [x] **API-019** | Phối hợp kiểm thử phân quyền RBAC 3 vai trò (TC-F09), chỉ số Observability (TC-F08) và hiệu quả Redis Cache dưới tải cao | `SP:3` | `Owner:La Văn Hiến` | `Deps:INF-012, API-018`

---

## 4. Nhật ký Thực thi Lộ trình (Execution Audit Log)

| Ngày giờ | Mã Task | Người thực hiện | Tóm tắt kết quả & Kiểm chứng |
| :--- | :---: | :---: | :--- |
| 2026-12-12 | `API-001`, `STR-002`, `STR-012`, `WEB-001`, `INF-001` | La Văn Hiến | Hoàn tất đặc tả kiến trúc, CSDL, giao diện & ma trận 15 kịch bản kiểm thử trong Báo cáo; khởi tạo kế hoạch WBS Excel & `docs/wbs/`. |
| 2026-12-12 20:33 | `INF-002` | La Văn Hiến | Đã tạo package.json (npm workspaces), tsconfig.base.json, cập nhật README.md; PASS npm install && tsc 5.9.3 |
| 2026-12-12 20:34 | `STR-001` | La Văn Hiến | Đã tạo gói @csla/shared (DTO 9 trường Bảng 3.10 + hằng số Kafka/Redis/RBAC); PASS npm run build --workspace=shared |
| 2026-12-12 20:35 | `STR-013` | La Văn Hiến | Đã tạo PiiMasker tuyến tính O(n) + 4/4 unit test PASS (10.000 dòng/22.2ms, raw_masked=true) |
| 2026-12-12 20:41 | `INF-003` | La Văn Hiến | Đã tạo docker-compose.yml (~5GB RAM ceiling) + infra/docker-compose.yml; PASS docker compose config --quiet |
| 2026-12-12 20:46 | `INF-004` | La Văn Hiến | Kafka 3.7 KRaft Healthy (422MiB/1GiB), dual-listener 9092/29092, auto-created raw-logs (3p) & dead-letter-queue (1p) |
| 2026-12-12 20:46 | `INF-006` | La Văn Hiến | Fluent Bit 3.0 Up (10.14MiB/150MiB, 0.23% CPU), storage_strategy=filesystem (500M), verified live push to Kafka raw-logs |
| 2026-12-12 21:08 | `INF-005` | La Văn Hiến | Elasticsearch 8.12.2 (1.02GiB/1.5GiB), Postgres 16 (39.8MiB, host :5433), Redis 7 (16.1MiB) đều Healthy; đã tạo .env.example |
| 2026-12-12 21:08 | `INF-007` | La Văn Hiến | init-es-ilm.sh Exited(0): nạp csla-ilm-policy 4 tầng, csla-logs-template (priority 500, 9 trường) & csla-logs-cold-template (best_compression) |
| 2026-12-12 21:19 | `API-002` | La Văn Hiến | Khởi tạo apps/api-service NestJS Modular 3 lớp, prefix /api/v1, ValidationPipe, Winston JSON Logger, 4 Singleton Clients (Prisma/Redis/ES/KafkaAdmin) và /api/v1/health; npm run build PASS. |
| 2026-12-12 21:20 | `API-003` | La Văn Hiến | Tạo apps/api-service/prisma/schema.prisma khớp 100% Bảng 3.9 (6 bảng: roles, users, alert_rules, incidents, daily_reports, audit_logs); prisma db push & xác minh \dt (6 rows) PASS. |
| 2026-12-12 21:21 | `API-004` | La Văn Hiến | Viết prisma/seed.ts idempotent tạo 3 roles (ADMIN/SRE_DEV/MANAGER), 3 tài khoản bcrypt Mục 5.1.2 (admin/engineer/manager) & 3 alert_rules mặc định; chạy 2 lần liên tiếp PASS + smoke test /api/v1/health 4/4 deps true. |
| 2026-12-12 21:23 | `WEB-002` | La Văn Hiến | Khởi tạo apps/web-dashboard (React 18 + Vite 6 + TailwindCSS Hybrid Neumorphism Soft UI + Recharts + Lucide), Axios JWT interceptor (401/403), AuthContext, AppShell Sidebar lọc theo 3 vai trò RBAC & SeverityBadge WCAG 2.2 AA; tsc -b && vite build PASS. |
| 2026-12-12 21:44 | `INF-008` | La Văn Hiến | Built @csla/log-generator CLI with 100-500 hosts & 4 formats (JSON/Nginx/Syslog/Multiline); tsc build passed |
| 2026-12-12 21:44 | `INF-009` | La Văn Hiến | Kafka batching producer verified at 101,037 events/min across 3 partitions |
| 2026-12-12 21:45 | `INF-010` | La Văn Hiến | Added --fatal-burst, --pii-sample, --malformed-rate, --mode=file scenarios; verified 100 FATAL burst, exact 10/100 malformed, and 10-line file sink |
| 2026-12-12 21:51 | `STR-003` | La Văn Hiến | Scaffolded @csla/alert-service (NestJS 3-layer, Singleton Prisma/Redis, Winston JSON, shutdown hooks); tsc build passed |
| 2026-12-12 21:51 | `STR-004` | La Văn Hiến | Built HotPathKafkaConsumer (alert-hot-path-group) processing raw-logs in RAM with 0 ES dependency; verified LAG=0 |
| 2026-12-12 21:51 | `STR-005` | La Văn Hiến | Built RuleEngineService caching alert_rules in RAM with OR/AND/LIKE condition parser & sliding-window threshold counter |
| 2026-12-12 21:51 | `STR-006` | La Văn Hiến | Implemented atomic Redis SET NX EX 60 + PG UPSERT; verified 100 FATAL burst -> 1 lock key (TTL 60s) & exact incident_count=100 |
| 2026-12-12 21:51 | `STR-007` | La Văn Hiến | Built INotificationChannel (GoF Strategy/Adapter) & NotificationDispatcher with automatic Telegram->Email fallback (R5) |
| 2026-12-12 21:51 | `STR-008` | La Văn Hiến | Built TelegramChannel HTTPS API with Deep-link & latency telemetry; live verified real Telegram MsgId=5 in 3,383ms (<= 30s) |
| 2026-12-12 21:52 | `STR-009` | La Văn Hiến | Built EmailChannel (Nodemailer SMTP via .env) HTML alert template & graceful fallback |
| 2026-12-12 21:52 | `STR-014` | La Văn Hiến | Scaffolded @csla/log-worker-service (log-worker-cold-path-group, sessionTimeout=9s, heartbeat=2.5s for <=15s failover); verified LAG=0 |
| 2026-12-12 21:52 | `STR-015` | La Văn Hiến | Implemented ILogParser & ParserFactory (Factory+Strategy) for JSON/Nginx/Syslog/Multiline + Fluent Bit unwrap; 5/5 unit tests passed |
| 2026-12-12 21:52 | `STR-016` | La Văn Hiến | Built DlqProducer routing 100% malformed logs to dead-letter-queue + Redis metrics:dlq_count (live verified 40/40, 0 worker crash) |
| 2026-12-12 21:52 | `STR-017` | La Văn Hiến | Built ElasticsearchBulkWriter (500 docs/1s, mandatory PiiMasker, backpressure cap); live verified 100% raw_masked=true & 0 unmasked PII on ES |
| 2026-12-12 21:58 | `API-005` | La Văn Hiến | AuthModule + POST /api/v1/auth/login (bcrypt + JWT + JSONB permissions); live verified HTTP 200 for admin/engineer/manager & HTTP 401 on wrong password; all 4 infra deps healthy |
| 2026-12-12 21:59 | `API-006` | La Văn Hiến | JwtAuthGuard, RolesGuard, @Roles, @CurrentUser & GET /api/v1/auth/me; 5/5 unit tests PASS verifying 401/403 RBAC matrix |
| 2026-12-12 22:01 | `API-007` | La Văn Hiến | AuditService + GET /api/v1/audit-logs (ADMIN only); live verified 6 real audit_logs rows for AUTH_LOGIN_SUCCESS & INCIDENT_STATUS_UPDATED |
| 2026-12-12 22:01 | `API-008` | La Văn Hiến | POST /api/v1/logs/search + GET /api/v1/logs/facets via ElasticsearchSearchAdapter (0% PG log queries); live verified 17,641 ES docs, TIMEOUT/host/severity/trace_id filters + 21-bucket auto_date_histogram |
| 2026-12-12 22:01 | `API-010` | La Văn Hiến | GET /api/v1/incidents (all 3 roles) & PATCH /api/v1/incidents/:id/status (ADMIN/SRE_DEV, MANAGER=403); live verified incidentCount=100 & OPEN->INVESTIGATING->RESOLVED transitions |
| 2026-12-12 22:03 | `API-009` | La Văn Hiến | Redis Search Cache SETEX search:{sha256} 30s in LogsService; 7/7 unit tests PASS; live verified MISS=25ms -> Redis TTL=30s -> HIT=1ms & 50 concurrent searches p95=321ms (<=3000ms SLA) |
| 2026-12-12 22:06 | `WEB-003` | La Văn Hiến | LoginPage (Soft UI card + 3 RBAC demo quick-fill pills + role redirect) & ProtectedRoute (preserves Deep-link + HTTP 403 guard); tsc & vite build PASS |
| 2026-12-12 22:07 | `WEB-004` | La Văn Hiến | LogExplorerPage + logs-api (full-text search, 5 filters, facets, Redis Cache HIT telemetry badge & Recharts stacked Timeline Histogram); tsc & vite build PASS |
| 2026-12-12 22:11 | `WEB-005` | La Văn Hiến | LogDetailRow (.neu-inset Stack Trace + JSON + PII highlight + 1-click Filter by trace_id) & Telegram Deep-link URL auto-hydration; live Playwright browser E2E PASS (<= 3 clicks, 0 console errors, 0 horizontal overflow at 1366x768 & 1920x1080) |
| 2026-12-12 22:11 | `WEB-006` | La Văn Hiến | IncidentsPage + incidents-api (4 Soft UI KPIs, dedup '100 log -> 1 cảnh báo' badge, RBAC read-only for MANAGER, PATCH status & 1-click Xem log for ADMIN/SRE_DEV); live Playwright browser E2E PASS |
| 2026-12-13 09:21 | `API-011`, `STR-010`, `API-012`, `API-013`, `API-014`, `API-015`, `API-016`, `API-017`, `API-018` | La Văn Hiến | Wave 7 PASS: 19/19 unit tests + live E2E (Hot-reload 1-2ms 0s downtime, TC-F09 403, Batch ES report 26ms + PDF 4.5KB/XLSX 9.7KB, Cold ILM compression 73.61% vs raw / 42.62% vs Hot, Observability 5s interval <=10s SLA) |
| 2026-12-13 09:32 | `WEB-007` | La Văn Hiến | Hoàn thiện ObservabilityPage.tsx (/observability) Soft UI: 4 KPI tabular-nums, 2 biểu đồ Recharts streaming, trạng thái 4 dịch vụ, cảnh báo BR-10, live polling 5s (<=10s). Playwright 1366x768 & 1920x1080 PASS 0 lỗi. |
| 2026-12-13 09:32 | `WEB-008` | La Văn Hiến | Hoàn thiện RulesIlmPage.tsx (/rules) Soft UI: CRUD AlertRule + công tắc toggle nạp nóng 0s downtime (Redis Pub/Sub), trực quan 4 tầng ILM & nút mô phỏng nén Cold >=60% (TC-F05/F09). Playwright PASS 0 lỗi. |
| 2026-12-13 09:32 | `WEB-009` | La Văn Hiến | Hoàn thiện DailyReportsPage.tsx (/reports) Soft UI: KPI SLA %, Top 10 mã lỗi Recharts, bảng SLA dịch vụ, nút Tổng hợp ngay & tải PDF (4528B) + Excel (9674B) qua JWT Blob cho cả Admin & Manager (TC-F07). Playwright PASS 0 lỗi. |
| 2026-12-13 09:43 | `INF-011` | La Văn Hiến | Hoàn thiện infra/nginx/nginx.conf mở cổng :3000 phục vụ SPA fallback + proxy /api/v1/* -> api-service:4000, limit_req_zone 100r/s burst=100 nodelay trả HTTP 429 JSON. Kiểm chứng thực tế: 50/50 search đồng thời 200 (p95=411ms), burst 220 req chặn sớm 429 JSON, Playwright full-stack trên :3000 PASS 0 lỗi. |
| 2026-12-13 09:43 | `INF-012` | La Văn Hiến | Hoàn thiện 5 Multi-stage Dockerfiles (Node 20 Alpine + Nginx 1.27 Alpine), .dockerignore & full-stack docker-compose.yml (log-worker-service hỗ trợ --scale). Kiểm chứng docker compose up -d --build: 9/9 container Up/Healthy, tổng RAM thực tế ~1.28 GB (trần mem_limit 3.90 GB <= 5.2 GB, fluent-bit 6.29 MiB / 0.15% CPU), container log-generator build & chạy sạch. |
| 2026-12-13 09:57 | `STR-011`, `STR-018`, `API-019` | La Văn Hiến | Kiểm chứng toàn bộ 8 API Phụ lục C qua Nginx :3000: RBAC 3 vai trò (MANAGER 403 trên rules/search/obs), Observability 4.18s <= 10s, Redis Search Cache 117ms->21ms, PDF/XLSX hợp lệ |
| 2026-12-13 10:03 | `INF-013` | La Văn Hiến | Xây dựng scripts/verify-ch5.ts và chạy PASS 9/9 kịch bản chức năng Bảng 5.1 (TC-F01..TC-F09): Fluent Bit 500/500 sau pause 30.1s, PII 4/4 định dạng 100%, Telegram dedup 442ms (100->1), ILM Cold 73.61%, Search Histogram, PDF/XLSX, Obs <=10s, Hot-reload 4ms & RBAC 403 |
| 2026-12-13 10:05 | `INF-014`, `INF-015` | La Văn Hiến | PASS TC-NFR03 (Fluent Bit CPU 0.35% <= 3%, RAM 10.82 MB <= 150 MB, 6 bảng PG & 0% query log, báo cáo 0.09s), TC-NFR04 (50 concurrent search 50/50 HTTP 200, p95=262ms <= 3s, 40/50 cache hit), TC-NFR05 (Obs 6.17s <= 10s, DLQ đúng 1,000/1,000 & ES 9,000/9,000, 0 crash) |
| 2026-12-13 10:08 | `INF-016` | La Văn Hiến | Hoàn tất npm run verify:ch5 (15/15 PASS trên 104,297 docs ES, nén ILM 72.03%, hot-reload 4ms, 100% PII masked, RAM 1.52GB) & xuất tự động docs/Ket-qua-kiem-thu-Chuong-5.md |
| 2026-12-13 10:12 | `INF-017` | La Văn Hiến | Chụp và kiểm duyệt trực quan đủ 5 ảnh độ phân giải cao 2x tại docs/screenshots/ (fig-5-1-observability, fig-5-2-log-explorer, fig-5-3-incidents-dedup, fig-5-4a-rules-ilm, fig-5-4b-daily-reports) khớp Bảng 5.1, 5.2 & Phụ lục D |
| 2026-12-13 10:13 | `INF-018` | La Văn Hiến | Nghiệm thu cuối toàn hệ thống 100% (64/64 tasks, 200/200 SP): 6/6 workspace build, 19/19 unit tests, 15/15 kiểm thử Chương 5 PASS, đối chiếu 5 kịch bản ATAM đạt, hoàn thiện README.md & kịch bản diễn tập bảo vệ 5 phút |
