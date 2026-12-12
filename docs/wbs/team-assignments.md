# Sổ tay Phân công Công việc Theo 5 Thành viên Nhóm (20% / Thành viên)

> Mỗi thành viên đảm nhận đúng **40 Story Points (20.0% tổng khối lượng 200 SP)**, sắp xếp theo đúng thứ tự đợt thi công để dễ dàng giao từng task cho Coding Agent.

## 👤 Vũ Anh Minh (`[Điền Mã SV]`) — 12 Tasks | 40 SP (20.0%)
- **Trọng tâm phụ trách:** Trưởng nhóm — Khung Monorepo, Shared DTOs, API Gateway Core, Auth JWT/RBAC, Audit Log, Pipeline Observability API & Điều phối tích hợp E2E
- **Câu lệnh mẫu giao Agent:** *"Hãy đọc `STATE.md` và thực hiện task tiếp theo của Vũ Anh Minh theo đúng `docs/wbs/ROADMAP.md`."*

| Đợt | Sprint | Mã Task | Phân hệ (Sheet) | Tên công việc | SP | Phụ thuộc | Trạng thái |
| :-: | :---: | :---: | :--- | :--- | :-: | :--- | :---: |
| Đợt 0 | Sprint 1 | **`API-001`** | `Tasks - API & Storage` | Thiết kế kiến trúc kết hợp EDA & Microservices, mô hình 4+1 Views, đánh giá ATAM & đặc tả 8 API cốt lõi | 2 | Không | Hoàn thành |
| Đợt 1 | Sprint 2 | **`INF-002`** | `Tasks - Infra & Testing` | Khởi tạo cấu trúc Monorepo TypeScript (package.json workspaces, tsconfig.base.json, .gitignore, README.md) | 3 | `API-001`, `INF-001` | Chưa thực hiện |
| Đợt 1 | Sprint 2 | **`STR-001`** | `Tasks - Stream & Worker` | Xây dựng gói shared/dtos định nghĩa RawLogEvent, NormalizedLogDocument (Bảng 3.10) & hằng số Kafka Topics | 3 | `INF-002`, `STR-012` | Chưa thực hiện |
| Đợt 3 | Sprint 2 | **`API-002`** | `Tasks - API & Storage` | Khởi tạo apps/api-service (NestJS Modular 3 lớp), cấu hình ValidationPipe, Winston Logger & Singleton Clients | 3 | `STR-001`, `INF-005` | Chưa thực hiện |
| Đợt 5 | Sprint 4 | **`API-005`** | `Tasks - API & Storage` | Xây dựng AuthModule với POST /api/v1/auth/login đối chiếu bcrypt và cấp phát Bearer JWT chứa thông tin vai trò | 4 | `API-004` | Chưa thực hiện |
| Đợt 5 | Sprint 4 | **`API-006`** | `Tasks - API & Storage` | Xây dựng JwtAuthGuard & RolesGuard kiểm soát chặt quyền truy cập cho từng endpoint theo ma trận Bảng PL.1 | 4 | `API-005` | Chưa thực hiện |
| Đợt 5 | Sprint 4 | **`API-007`** | `Tasks - API & Storage` | Xây dựng AuditService tự động ghi vết vào bảng audit_logs cho các thao tác đăng nhập & thay đổi quy tắc quản trị | 3 | `API-006` | Chưa thực hiện |
| Đợt 7 | Sprint 5 | **`API-016`** | `Tasks - API & Storage` | Xây dựng KafkaLagCollector kết nối Kafka Admin API đọc offset hiện tại để tính Queue Backlog & tốc độ tiếp nhận | 4 | `API-006`, `STR-004`, `STR-014` | Chưa thực hiện |
| Đợt 7 | Sprint 5 | **`API-017`** | `Tasks - API & Storage` | Xây dựng StorageHealthCollector đọc dung lượng đĩa/shard từ Elasticsearch Stats API và bộ đếm lỗi parse/DLQ từ Redis | 4 | `API-006`, `STR-016`, `STR-017` | Chưa thực hiện |
| Đợt 7 | Sprint 5 | **`API-018`** | `Tasks - API & Storage` | Hoàn thiện endpoint GET /api/v1/observability/metrics kèm logic cảnh báo sức khỏe khi đĩa >= 80% hoặc nghẽn backlog | 4 | `API-016`, `API-017` | Chưa thực hiện |
| Đợt 9 | Sprint 6 | **`API-019`** | `Tasks - API & Storage` | Phối hợp kiểm thử phân quyền RBAC 3 vai trò (TC-F09), chỉ số Observability (TC-F08) và hiệu quả Redis Cache dưới tải cao | 3 | `INF-012`, `API-018` | Chưa thực hiện |
| Đợt 9 | Sprint 6 | **`INF-018`** | `Tasks - Infra & Testing` | Điều phối chạy tích hợp End-to-End toàn nhóm, đối chiếu 5 kịch bản ATAM & diễn tập kịch bản thuyết trình Demo | 3 | `INF-017` | Chưa thực hiện |

---

## 👤 Nguyễn Trung Hiếu (`[Điền Mã SV]`) — 12 Tasks | 40 SP (20.0%)
- **Trọng tâm phụ trách:** Luồng Hot Path (alert-service) — Kafka Stream Consumer trên RAM, Rule Engine, Khử trùng lặp Redis (TTL 60s), Telegram Bot/SMTP & API Sự cố/Quy tắc
- **Câu lệnh mẫu giao Agent:** *"Hãy đọc `STATE.md` và thực hiện task tiếp theo của Nguyễn Trung Hiếu theo đúng `docs/wbs/ROADMAP.md`."*

| Đợt | Sprint | Mã Task | Phân hệ (Sheet) | Tên công việc | SP | Phụ thuộc | Trạng thái |
| :-: | :---: | :---: | :--- | :--- | :-: | :--- | :---: |
| Đợt 0 | Sprint 1 | **`STR-002`** | `Tasks - Stream & Worker` | Đặc tả quy trình phát hiện sự cố tức thời Hot Path (<= 30s), khử trùng lặp Redis & thông báo Telegram | 2 | Không | Hoàn thành |
| Đợt 4 | Sprint 3 | **`STR-003`** | `Tasks - Stream & Worker` | Khởi tạo dịch vụ NestJS apps/alert-service theo cấu trúc Modular 3 lớp, kết nối Prisma, Redis & Winston Logger | 3 | `STR-001`, `STR-002`, `API-004` | Chưa thực hiện |
| Đợt 4 | Sprint 3 | **`STR-004`** | `Tasks - Stream & Worker` | Xây dựng HotPathKafkaConsumer đọc trực tiếp topic raw-logs trên RAM theo Consumer Group độc lập | 3 | `STR-003`, `INF-004` | Chưa thực hiện |
| Đợt 4 | Sprint 3 | **`STR-005`** | `Tasks - Stream & Worker` | Xây dựng RuleEngineService lưu cache alert_rules trên RAM, khớp lỗi FATAL/CRITICAL & ngưỡng tần suất HTTP 5xx | 4 | `STR-004` | Chưa thực hiện |
| Đợt 4 | Sprint 3 | **`STR-006`** | `Tasks - Stream & Worker` | Hiện thực khóa nguyên tử Redis (SET incident:{hash} 1 NX EX 60) & gom nhóm biến đếm incident_count trên PG | 4 | `STR-005` | Chưa thực hiện |
| Đợt 4 | Sprint 3 | **`STR-007`** | `Tasks - Stream & Worker` | Thiết kế interface INotificationChannel (Strategy & Adapter Pattern) kèm cơ chế fallback khi lỗi kênh chính | 3 | `STR-006` | Chưa thực hiện |
| Đợt 4 | Sprint 3 | **`STR-008`** | `Tasks - Stream & Worker` | Xây dựng TelegramChannel gọi HTTPS Telegram Bot API gửi tin nhắn khẩn kèm độ trễ & liên kết Deep-link | 4 | `STR-007` | Chưa thực hiện |
| Đợt 4 | Sprint 3 | **`STR-009`** | `Tasks - Stream & Worker` | Xây dựng EmailChannel (Nodemailer SMTP qua biến môi trường .env) gửi thông báo sự cố chi tiết | 3 | `STR-007` | Chưa thực hiện |
| Đợt 5 | Sprint 4 | **`API-010`** | `Tasks - API & Storage` | Xây dựng GET /api/v1/incidents (lọc/phân trang) và PATCH /api/v1/incidents/:id/status cập nhật tiến độ xử lý | 3 | `API-006`, `STR-006` | Chưa thực hiện |
| Đợt 7 | Sprint 5 | **`API-011`** | `Tasks - API & Storage` | Xây dựng GET/POST /api/v1/alert-rules & PUT /api/v1/alert-rules/:id kèm phát sự kiện Redis Pub/Sub rules:updated | 3 | `API-007` | Chưa thực hiện |
| Đợt 7 | Sprint 5 | **`STR-010`** | `Tasks - Stream & Worker` | Hiện thực subscriber lắng nghe Redis Pub/Sub (rules:updated) trên alert-service để nạp lại rule 0s downtime | 4 | `STR-005`, `API-011` | Chưa thực hiện |
| Đợt 9 | Sprint 6 | **`STR-011`** | `Tasks - Stream & Worker` | Thiết lập Bot qua @BotFather, tối ưu độ trễ cảnh báo toàn trình <= 30s dưới bão tải & kiểm chứng TC-F03, TC-F04 | 4 | `INF-012`, `STR-010` | Chưa thực hiện |

---

## 👤 Nguyễn Văn Nghiệp (`[Điền Mã SV]`) — 12 Tasks | 40 SP (20.0%)
- **Trọng tâm phụ trách:** Luồng Cold Path (log-worker-service) — Đa Parser, Bộ lọc PII Masking, Hàng đợi lỗi DLQ, Bulk Index ES, Chính sách ILM 4 tầng & Cron Báo cáo PDF/Excel
- **Câu lệnh mẫu giao Agent:** *"Hãy đọc `STATE.md` và thực hiện task tiếp theo của Nguyễn Văn Nghiệp theo đúng `docs/wbs/ROADMAP.md`."*

| Đợt | Sprint | Mã Task | Phân hệ (Sheet) | Tên công việc | SP | Phụ thuộc | Trạng thái |
| :-: | :---: | :---: | :--- | :--- | :-: | :--- | :---: |
| Đợt 0 | Sprint 1 | **`STR-012`** | `Tasks - Stream & Worker` | Đặc tả hệ thống FR/NFR, Cây giá trị Utility Tree, 5 kịch bản QAS và quy tắc chuẩn hóa/vòng đời dữ liệu Cold Path | 2 | Không | Hoàn thành |
| Đợt 1 | Sprint 2 | **`STR-013`** | `Tasks - Stream & Worker` | Xây dựng PiiMasker trong shared/masking dùng Regex tuyến tính che 100% password, token, email, SĐT thành *** | 3 | `STR-001` | Chưa thực hiện |
| Đợt 2 | Sprint 2 | **`INF-007`** | `Tasks - Infra & Testing` | Viết script init-es-ilm.sh tự động nạp chính sách Elasticsearch ILM 4 tầng & Index Template logs-* | 3 | `INF-005`, `STR-012` | Chưa thực hiện |
| Đợt 4 | Sprint 3 | **`STR-014`** | `Tasks - Stream & Worker` | Khởi tạo apps/log-worker-service & cấu hình Kafka Consumer Group tối ưu thời gian Failover <= 15 giây | 3 | `STR-013`, `INF-004` | Chưa thực hiện |
| Đợt 4 | Sprint 3 | **`STR-015`** | `Tasks - Stream & Worker` | Hiện thực ILogParser & ParserFactory (Factory Method + Strategy) giải mã JSON, Nginx, Syslog & Multiline | 4 | `STR-014` | Chưa thực hiện |
| Đợt 4 | Sprint 3 | **`STR-016`** | `Tasks - Stream & Worker` | Định tuyến 100% dòng log sai định dạng cú pháp sang Kafka topic dead-letter-queue & tăng biến đếm lỗi Redis | 3 | `STR-015` | Chưa thực hiện |
| Đợt 4 | Sprint 3 | **`STR-017`** | `Tasks - Stream & Worker` | Xây dựng ElasticsearchBulkWriter gom lô (500 bản ghi / 1 giây) đẩy qua HTTP _bulk API vào chỉ mục logs-YYYY.MM.DD | 4 | `STR-015`, `INF-007` | Chưa thực hiện |
| Đợt 7 | Sprint 5 | **`API-012`** | `Tasks - API & Storage` | Xây dựng BatchReportCronService chạy tổng hợp thống kê ngày độc lập trên Elasticsearch (0% chạm DB nghiệp vụ) | 4 | `API-006`, `STR-017` | Chưa thực hiện |
| Đợt 7 | Sprint 5 | **`API-013`** | `Tasks - API & Storage` | Hiện thực module sinh tệp báo cáo vận hành chuẩn định dạng PDF và Excel (.xlsx) kèm gửi thông báo email | 4 | `API-012` | Chưa thực hiện |
| Đợt 7 | Sprint 5 | **`API-014`** | `Tasks - API & Storage` | Xây dựng GET /api/v1/reports/daily và GET /api/v1/reports/:id/export?format=pdf\|xlsx phục vụ 3 vai trò RBAC | 4 | `API-013` | Chưa thực hiện |
| Đợt 7 | Sprint 5 | **`API-015`** | `Tasks - API & Storage` | Xây dựng endpoint truy vấn cấu hình chính sách csla-ilm-policy và kích hoạt mô phỏng nén Cold cho kiểm thử Demo | 3 | `API-006`, `INF-007` | Chưa thực hiện |
| Đợt 9 | Sprint 6 | **`STR-018`** | `Tasks - Stream & Worker` | Tinh chỉnh hiệu năng đọc/ghi song song nhiều phân vùng Kafka và phối hợp kiểm chứng TC-F02, TC-NFR02, TC-NFR05 | 3 | `INF-012`, `STR-016`, `STR-017` | Chưa thực hiện |

---

## 👤 Dương Việt Nam (`[Điền Mã SV]`) — 13 Tasks | 40 SP (20.0%)
- **Trọng tâm phụ trách:** CSDL & Giao diện — Prisma PostgreSQL 16 (6 bảng + Seed), API Tìm kiếm Log + Redis Cache 30s & Giao diện Web Dashboard 6 màn hình (React/Tailwind/Recharts)
- **Câu lệnh mẫu giao Agent:** *"Hãy đọc `STATE.md` và thực hiện task tiếp theo của Dương Việt Nam theo đúng `docs/wbs/ROADMAP.md`."*

| Đợt | Sprint | Mã Task | Phân hệ (Sheet) | Tên công việc | SP | Phụ thuộc | Trạng thái |
| :-: | :---: | :---: | :--- | :--- | :-: | :--- | :---: |
| Đợt 0 | Sprint 1 | **`WEB-001`** | `Tasks - Web Dashboard` | Thiết kế lược đồ CSDL (Bảng 3.9, 3.10), nguyên lý SOLID/GoF Patterns & đặc tả 6 màn hình Web Dashboard (Bảng 3.12) | 2 | Không | Hoàn thành |
| Đợt 3 | Sprint 2 | **`API-003`** | `Tasks - API & Storage` | Thiết kế schema.prisma & chạy migration khởi tạo 6 bảng quản trị (users, roles, alert_rules, incidents, daily_reports, audit_logs) | 4 | `API-002`, `WEB-001` | Chưa thực hiện |
| Đợt 3 | Sprint 2 | **`API-004`** | `Tasks - API & Storage` | Viết prisma/seed.ts tạo 3 vai trò RBAC, 3 tài khoản mẫu (admin, engineer, manager) & bộ quy tắc cảnh báo mặc định | 2 | `API-003` | Chưa thực hiện |
| Đợt 3 | Sprint 2 | **`WEB-002`** | `Tasks - Web Dashboard` | Khởi tạo apps/web-dashboard (React 18 + TypeScript + Vite + TailwindCSS + Recharts), Axios Client & Sidebar RBAC | 3 | `INF-002`, `WEB-001` | Chưa thực hiện |
| Đợt 5 | Sprint 4 | **`API-008`** | `Tasks - API & Storage` | Xây dựng POST /api/v1/logs/search biên dịch Elasticsearch Query DSL đa chiều kèm date_histogram aggregation | 4 | `API-006`, `STR-017` | Chưa thực hiện |
| Đợt 5 | Sprint 4 | **`API-009`** | `Tasks - API & Storage` | Tích hợp cơ chế kiểm tra Cache Hit / Cache Miss trên Redis (SETEX search:{query_hash} 30) cho API tìm kiếm | 3 | `API-008` | Chưa thực hiện |
| Đợt 6 | Sprint 4 | **`WEB-003`** | `Tasks - Web Dashboard` | Xây dựng trang Đăng nhập (/login), lưu phiên JWT và điều hướng mặc định theo vai trò (Admin, SRE/Dev, Manager) | 3 | `WEB-002`, `API-006` | Chưa thực hiện |
| Đợt 6 | Sprint 4 | **`WEB-004`** | `Tasks - Web Dashboard` | Xây dựng giao diện Tra cứu Log toàn văn (/logs) với thanh tìm kiếm, bộ lọc đa chiều & biểu đồ Timeline Histogram | 4 | `WEB-003`, `API-009` | Chưa thực hiện |
| Đợt 6 | Sprint 4 | **`WEB-005`** | `Tasks - Web Dashboard` | Hiện thực dòng log mở rộng xem JSON/Stack Trace, đọc URL Deep-link từ Telegram & nút 1-click 'Filter by trace_id' | 3 | `WEB-004`, `STR-008` | Chưa thực hiện |
| Đợt 6 | Sprint 4 | **`WEB-006`** | `Tasks - Web Dashboard` | Xây dựng giao diện Danh sách Sự cố (/incidents) hiển thị số lượng log trùng lặp gom nhóm & đổi trạng thái xử lý | 3 | `WEB-003`, `API-010` | Chưa thực hiện |
| Đợt 8 | Sprint 5 | **`WEB-007`** | `Tasks - Web Dashboard` | Xây dựng trang Dashboard Tổng quan & Pipeline Observability (/observability) tự động cập nhật mỗi <= 10 giây | 4 | `WEB-003`, `API-018` | Chưa thực hiện |
| Đợt 8 | Sprint 5 | **`WEB-008`** | `Tasks - Web Dashboard` | Xây dựng giao diện Tạo/Sửa/Bật tắt quy tắc cảnh báo động (/rules) và bảng trực quan hóa 4 tầng chính sách ILM | 3 | `WEB-003`, `STR-010`, `API-015` | Chưa thực hiện |
| Đợt 8 | Sprint 5 | **`WEB-009`** | `Tasks - Web Dashboard` | Xây dựng giao diện Báo cáo Ngày (/reports) hiển thị SLA %, Top dịch vụ/mã lỗi, nút tổng hợp ngay & tải PDF/Excel | 2 | `WEB-003`, `API-014` | Chưa thực hiện |

---

## 👤 La Văn Hiến (`[Điền Mã SV]`) — 15 Tasks | 40 SP (20.0%)
- **Trọng tâm phụ trách:** Hạ tầng & Kiểm thử Chương 5 — Docker Compose (giới hạn RAM), Kafka KRaft, Fluent Bit Local Buffer, Nginx Rate-limit, Log Generator 100k/phút & Tự động kiểm thử TC-F/TC-NFR
- **Câu lệnh mẫu giao Agent:** *"Hãy đọc `STATE.md` và thực hiện task tiếp theo của La Văn Hiến theo đúng `docs/wbs/ROADMAP.md`."*

| Đợt | Sprint | Mã Task | Phân hệ (Sheet) | Tên công việc | SP | Phụ thuộc | Trạng thái |
| :-: | :---: | :---: | :--- | :--- | :-: | :--- | :---: |
| Đợt 0 | Sprint 1 | **`INF-001`** | `Tasks - Infra & Testing` | Chuẩn hóa cấu hình hạ tầng Demo Docker Compose (Bảng 3.8) & thiết kế ma trận 15 kịch bản kiểm thử Chương 5 | 2 | Không | Hoàn thành |
| Đợt 2 | Sprint 2 | **`INF-003`** | `Tasks - Infra & Testing` | Thiết kế docker-compose.yml tổng thể kèm healthcheck, mạng nội bộ csla-net & giới hạn cứng RAM (~5 GB) | 3 | `INF-001`, `INF-002` | Chưa thực hiện |
| Đợt 2 | Sprint 2 | **`INF-004`** | `Tasks - Infra & Testing` | Cấu hình Apache Kafka 3.7 chế độ KRaft (không ZooKeeper), dual-listener (9092/29092) & khởi tạo topics | 3 | `INF-003` | Chưa thực hiện |
| Đợt 2 | Sprint 2 | **`INF-005`** | `Tasks - Infra & Testing` | Cấu hình containers Elasticsearch 8.x (Heap 1GB), PostgreSQL 16, Redis 7 kèm volumes & tệp .env.example | 3 | `INF-003` | Chưa thực hiện |
| Đợt 2 | Sprint 2 | **`INF-006`** | `Tasks - Infra & Testing` | Cấu hình Fluent Bit (fluent-bit.conf, parsers.conf) bật đệm đĩa cục bộ <= 500 MB & giới hạn RAM <= 150 MB | 3 | `INF-004` | Chưa thực hiện |
| Đợt 4 | Sprint 3 | **`INF-008`** | `Tasks - Infra & Testing` | Xây dựng khung CLI apps/log-generator (TypeScript) sinh mẫu log đa định dạng cho 100–500 máy chủ giả lập | 3 | `STR-001`, `INF-004` | Chưa thực hiện |
| Đợt 4 | Sprint 3 | **`INF-009`** | `Tasks - Infra & Testing` | Hiện thực chế độ bắn bão log tốc độ cao (--rate=100000) dùng Kafka batching & khóa phân vùng service:host | 3 | `INF-008` | Chưa thực hiện |
| Đợt 4 | Sprint 3 | **`INF-010`** | `Tasks - Infra & Testing` | Bổ sung các cờ kịch bản kiểm thử chuyên biệt: --fatal-burst, --pii-sample, --malformed-rate & --mode=file | 2 | `INF-006`, `INF-009` | Chưa thực hiện |
| Đợt 8 | Sprint 5 | **`INF-011`** | `Tasks - Infra & Testing` | Cấu hình Nginx Reverse Proxy (infra/nginx/nginx.conf) mở cổng :3000 & thiết lập Rate Limiting | 3 | `API-018`, `WEB-007`, `WEB-008`, `WEB-009` | Chưa thực hiện |
| Đợt 8 | Sprint 5 | **`INF-012`** | `Tasks - Infra & Testing` | Viết Dockerfiles multi-stage (Node 20 Alpine) tối ưu kích thước image cho 3 dịch vụ NestJS, Web & Generator | 2 | `INF-011`, `INF-010` | Chưa thực hiện |
| Đợt 9 | Sprint 6 | **`INF-013`** | `Tasks - Infra & Testing` | Viết script kiểm thử tự động 9 kịch bản chức năng Bảng 5.1 (TC-F01 đến TC-F09) | 3 | `STR-011`, `STR-018`, `API-019` | Chưa thực hiện |
| Đợt 9 | Sprint 6 | **`INF-014`** | `Tasks - Infra & Testing` | Thực thi đo đạc hiệu năng độ trễ cảnh báo <= 30s (TC-NFR01) & chịu tải 100k/phút + Failover <= 15s (TC-NFR02) | 3 | `INF-013` | Chưa thực hiện |
| Đợt 9 | Sprint 6 | **`INF-015`** | `Tasks - Infra & Testing` | Đo cô lập tài nguyên Agent/DB (TC-NFR03), tải 50 tìm kiếm đồng thời p95 <= 3s (TC-NFR04) & 100% DLQ (TC-NFR05) | 3 | `INF-013` | Chưa thực hiện |
| Đợt 9 | Sprint 6 | **`INF-016`** | `Tasks - Infra & Testing` | Kiểm chứng tỷ lệ nén ILM >= 60%, Hot-reload 0s downtime, 100% PII masked (TC-NFR06) & xuất báo cáo số liệu | 2 | `INF-014`, `INF-015` | Chưa thực hiện |
| Đợt 9 | Sprint 6 | **`INF-017`** | `Tasks - Infra & Testing` | Chụp bộ ảnh minh chứng Hình 5.1 – 5.4 và điền toàn bộ số đo thực tế vào Bảng 5.1, Bảng 5.2 & Phụ lục D | 2 | `INF-016` | Chưa thực hiện |

---
