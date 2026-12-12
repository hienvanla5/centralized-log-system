# Lộ trình Thực thi Chuẩn & Đồ thị Phụ thuộc Công việc (DAG Execution Roadmap)

Tài liệu này định nghĩa **thứ tự thi công bắt buộc (10 Đợt / Waves trải qua 6 Sprints)** cho toàn bộ **64 Tasks (200 Story Points)** của hệ thống CSLA.

## Nguyên tắc Thực thi Dành cho Coding Agent

1. **Kiểm tra Tiên quyết Trước Khi Code:** Khi người dùng yêu cầu *"Thực hiện task `<TASK_ID>`"*, Agent **BẮT BUỘC** mở `STATE.md` và đối chiếu cột `Phụ thuộc` tại tài liệu này.
   - Nếu mọi task tiên quyết đã `[x] Hoàn thành`: Tiến hành thực hiện ngay.
   - Nếu còn task tiên quyết ở trạng thái `[ ] Chưa thực hiện`: Thông báo rõ danh sách task tiên quyết còn thiếu và đề xuất thực hiện theo đúng thứ tự lộ trình (hoặc tạo interface/mock tối thiểu nếu người dùng yêu cầu làm độc lập).
2. **Cổng Kiểm chứng (Verification Gate):** Một task chỉ được chuyển sang `[x] Hoàn thành` trong `STATE.md` sau khi vượt qua lệnh kiểm chứng của đợt tương ứng.
3. **Đồng bộ Trạng thái Kép:** Sau khi cập nhật `STATE.md`, chạy `python .agents/skills/execute-wbs-task/scripts/sync_state_to_xlsx.py` để đồng bộ tiến độ sang file Excel của nhóm.

## Sơ đồ Luồng Phụ thuộc 10 Đợt Thi công (Mermaid DAG)

```mermaid
flowchart TD
    W0["Đợt 0 (Sprint 1): Đặc tả Báo cáo (5 tasks - Đã xong)"]
    W1["Đợt 1 (Sprint 2A): Khung Monorepo & @csla/shared (INF-002, STR-001, STR-013)"]
    W2["Đợt 2 (Sprint 2B): Hạ tầng Docker ~5GB, Kafka KRaft, ES ILM, PG, Redis, Fluent Bit (INF-003..007)"]
    W3["Đợt 3 (Sprint 2C): Khung api-service, Prisma 6 bảng + Seed & Khung web-dashboard (API-002..004, WEB-002)"]
    W4A["Đợt 4A (Sprint 3): Công cụ log-generator 100k/phút (INF-008..010)"]
    W4B["Đợt 4B (Sprint 3): Luồng Hot Path alert-service + Redis Dedup + Telegram/SMTP (STR-003..009)"]
    W4C["Đợt 4C (Sprint 3): Luồng Cold Path log-worker-service + Parser + DLQ + Bulk ES (STR-014..017)"]
    W5["Đợt 5 (Sprint 4A): Auth JWT/RBAC, Audit Log, Search Cache 30s & Incidents API (API-005..010)"]
    W6["Đợt 6 (Sprint 4B): UI Login, Log Explorer <= 3 clicks & Incidents (WEB-003..006)"]
    W7["Đợt 7 (Sprint 5A): Hot-Reload Rule, Cron Báo cáo PDF/Excel, ILM API & Observability API (API-011..018, STR-010)"]
    W8["Đợt 8 (Sprint 5B): UI Observability/Rules/Reports, Nginx Proxy :3000 & Dockerfiles (WEB-007..009, INF-011..012)"]
    W9["Đợt 9 (Sprint 6): Kiểm thử tự động TC-F01..09 & TC-NFR01..06, Chụp Hình 5.1-5.4 & Bảo vệ (INF-013..018, STR-011/018, API-019)"]

    W0 --> W1 --> W2
    W2 --> W3
    W2 --> W4A
    W3 --> W4B
    W2 --> W4C
    W1 --> W4C
    W3 --> W5
    W4B --> W5
    W4C --> W5
    W5 --> W6
    W5 --> W7
    W4B --> W7
    W4C --> W7
    W6 --> W8
    W7 --> W8
    W4A --> W8
    W8 --> W9
```

---

## Chi tiết Thứ tự Thực hiện Từng Đợt (Wave 0 → Wave 9)

### Đợt 0 (Sprint 1 — Đã hoàn tất)
- **Mục tiêu đợt:** Chuẩn hóa đặc tả kiến trúc, CSDL, giao diện & ma trận kiểm thử từ Báo cáo
- **Khối lượng:** `5 Tasks` — `10 Story Points`

| Thứ tự | Mã Task | Tên công việc | Phụ trách | SP | Phụ thuộc bắt buộc | Cổng kiểm chứng hoàn thành |
| :---: | :---: | :--- | :--- | :-: | :--- | :--- |
| 1 | **`INF-001`** | Chuẩn hóa cấu hình hạ tầng Demo Docker Compose (Bảng 3.8) & thiết kế ma trận 15 kịch bản kiểm thử Chương 5 | La Văn Hiến | 2 | Không | `Đã nghiệm thu trong Báo cáo Bảng 3.8 & Chương 5` |
| 2 | **`STR-002`** | Đặc tả quy trình phát hiện sự cố tức thời Hot Path (<= 30s), khử trùng lặp Redis & thông báo Telegram | Nguyễn Trung Hiếu | 2 | Không | `Đã nghiệm thu trong Báo cáo Chương 1 & Hình 3.6` |
| 3 | **`STR-012`** | Đặc tả hệ thống FR/NFR, Cây giá trị Utility Tree, 5 kịch bản QAS và quy tắc chuẩn hóa/vòng đời dữ liệu Cold Path | Nguyễn Văn Nghiệp | 2 | Không | `Đã nghiệm thu trong Báo cáo Chương 2 & Bảng 3.10–3.11` |
| 4 | **`API-001`** | Thiết kế kiến trúc kết hợp EDA & Microservices, mô hình 4+1 Views, đánh giá ATAM & đặc tả 8 API cốt lõi | Vũ Anh Minh | 2 | Không | `Đã nghiệm thu trong Báo cáo Chương 3, 4 & Phụ lục C` |
| 5 | **`WEB-001`** | Thiết kế lược đồ CSDL (Bảng 3.9, 3.10), nguyên lý SOLID/GoF Patterns & đặc tả 6 màn hình Web Dashboard (Bảng 3.12) | Dương Việt Nam | 2 | Không | `Đã nghiệm thu trong Báo cáo Chương 3 (Bảng 3.9–3.14)` |

### Đợt 1 (Sprint 2A — Nền tảng gốc)
- **Mục tiêu đợt:** Khởi tạo Monorepo TypeScript & gói dùng chung @csla/shared (DTOs + PII Masking)
- **Khối lượng:** `3 Tasks` — `9 Story Points`

| Thứ tự | Mã Task | Tên công việc | Phụ trách | SP | Phụ thuộc bắt buộc | Cổng kiểm chứng hoàn thành |
| :---: | :---: | :--- | :--- | :-: | :--- | :--- |
| 1 | **`INF-002`** | Khởi tạo cấu trúc Monorepo TypeScript (package.json workspaces, tsconfig.base.json, .gitignore, README.md) | Vũ Anh Minh | 3 | `API-001`, `INF-001` | `npm install && npx tsc --version` |
| 2 | **`STR-001`** | Xây dựng gói shared/dtos định nghĩa RawLogEvent, NormalizedLogDocument (Bảng 3.10) & hằng số Kafka Topics | Vũ Anh Minh | 3 | `INF-002`, `STR-012` | `npm run build --workspace=shared` |
| 3 | **`STR-013`** | Xây dựng PiiMasker trong shared/masking dùng Regex tuyến tính che 100% password, token, email, SĐT thành *** | Nguyễn Văn Nghiệp | 3 | `STR-001` | `npm run build --workspace=shared (kiểm tra mask password/token/email/phone -> ***)` |

### Đợt 2 (Sprint 2B — Hạ tầng Docker)
- **Mục tiêu đợt:** Dựng Docker Compose (~5GB RAM), Kafka KRaft, ES 8.x + ILM, Postgres 16, Redis 7 & Fluent Bit
- **Khối lượng:** `5 Tasks` — `15 Story Points`

| Thứ tự | Mã Task | Tên công việc | Phụ trách | SP | Phụ thuộc bắt buộc | Cổng kiểm chứng hoàn thành |
| :---: | :---: | :--- | :--- | :-: | :--- | :--- |
| 1 | **`INF-003`** | Thiết kế docker-compose.yml tổng thể kèm healthcheck, mạng nội bộ csla-net & giới hạn cứng RAM (~5 GB) | La Văn Hiến | 3 | `INF-001`, `INF-002` | `docker compose config --quiet` |
| 2 | **`INF-004`** | Cấu hình Apache Kafka 3.7 chế độ KRaft (không ZooKeeper), dual-listener (9092/29092) & khởi tạo topics | La Văn Hiến | 3 | `INF-003` | `docker compose up -d kafka kafka-init && docker compose ps kafka` |
| 3 | **`INF-005`** | Cấu hình containers Elasticsearch 8.x (Heap 1GB), PostgreSQL 16, Redis 7 kèm volumes & tệp .env.example | La Văn Hiến | 3 | `INF-003` | `docker compose up -d postgres redis elasticsearch && docker compose ps` |
| 4 | **`INF-006`** | Cấu hình Fluent Bit (fluent-bit.conf, parsers.conf) bật đệm đĩa cục bộ <= 500 MB & giới hạn RAM <= 150 MB | La Văn Hiến | 3 | `INF-004` | `docker compose up -d fluent-bit && docker stats --no-stream fluent-bit` |
| 5 | **`INF-007`** | Viết script init-es-ilm.sh tự động nạp chính sách Elasticsearch ILM 4 tầng & Index Template logs-* | Nguyễn Văn Nghiệp | 3 | `INF-005`, `STR-012` | `Invoke-RestMethod http://localhost:9200/_ilm/policy/csla-ilm-policy` |

### Đợt 3 (Sprint 2C — Khung App & CSDL)
- **Mục tiêu đợt:** Khởi tạo khung api-service, Prisma 6 bảng + Seed 3 vai trò RBAC & khung web-dashboard
- **Khối lượng:** `4 Tasks` — `12 Story Points`

| Thứ tự | Mã Task | Tên công việc | Phụ trách | SP | Phụ thuộc bắt buộc | Cổng kiểm chứng hoàn thành |
| :---: | :---: | :--- | :--- | :-: | :--- | :--- |
| 1 | **`API-002`** | Khởi tạo apps/api-service (NestJS Modular 3 lớp), cấu hình ValidationPipe, Winston Logger & Singleton Clients | Vũ Anh Minh | 3 | `STR-001`, `INF-005` | `npm run build --workspace=apps/api-service` |
| 2 | **`API-003`** | Thiết kế schema.prisma & chạy migration khởi tạo 6 bảng quản trị (users, roles, alert_rules, incidents, daily_reports, audit_logs) | Dương Việt Nam | 4 | `API-002`, `WEB-001` | `npx prisma db push --schema=apps/api-service/prisma/schema.prisma` |
| 3 | **`API-004`** | Viết prisma/seed.ts tạo 3 vai trò RBAC, 3 tài khoản mẫu (admin, engineer, manager) & bộ quy tắc cảnh báo mặc định | Dương Việt Nam | 2 | `API-003` | `npm run seed --workspace=apps/api-service` |
| 4 | **`WEB-002`** | Khởi tạo apps/web-dashboard (React 18 + TypeScript + Vite + TailwindCSS + Recharts), Axios Client & Sidebar RBAC | Dương Việt Nam | 3 | `INF-002`, `WEB-001` | `npm run build --workspace=apps/web-dashboard` |

### Đợt 4 (Sprint 3 — Luồng Dữ liệu Lõi)
- **Mục tiêu đợt:** Phát triển song song: log-generator (100k/phút), Hot Path (alert-service) & Cold Path (log-worker-service)
- **Khối lượng:** `14 Tasks` — `46 Story Points`

| Thứ tự | Mã Task | Tên công việc | Phụ trách | SP | Phụ thuộc bắt buộc | Cổng kiểm chứng hoàn thành |
| :---: | :---: | :--- | :--- | :-: | :--- | :--- |
| 1 | **`INF-008`** | Xây dựng khung CLI apps/log-generator (TypeScript) sinh mẫu log đa định dạng cho 100–500 máy chủ giả lập | La Văn Hiến | 3 | `STR-001`, `INF-004` | `npm run build --workspace=apps/log-generator` |
| 2 | **`INF-009`** | Hiện thực chế độ bắn bão log tốc độ cao (--rate=100000) dùng Kafka batching & khóa phân vùng service:host | La Văn Hiến | 3 | `INF-008` | `npm run log-generator -- --rate=100000 --duration=5` |
| 3 | **`INF-010`** | Bổ sung các cờ kịch bản kiểm thử chuyên biệt: --fatal-burst, --pii-sample, --malformed-rate & --mode=file | La Văn Hiến | 2 | `INF-006`, `INF-009` | `npm run log-generator -- --fatal-burst=true --duplicates=100` |
| 4 | **`STR-003`** | Khởi tạo dịch vụ NestJS apps/alert-service theo cấu trúc Modular 3 lớp, kết nối Prisma, Redis & Winston Logger | Nguyễn Trung Hiếu | 3 | `STR-001`, `STR-002`, `API-004` | `npm run build --workspace=apps/alert-service` |
| 5 | **`STR-004`** | Xây dựng HotPathKafkaConsumer đọc trực tiếp topic raw-logs trên RAM theo Consumer Group độc lập | Nguyễn Trung Hiếu | 3 | `STR-003`, `INF-004` | `npm run build --workspace=apps/alert-service` |
| 6 | **`STR-005`** | Xây dựng RuleEngineService lưu cache alert_rules trên RAM, khớp lỗi FATAL/CRITICAL & ngưỡng tần suất HTTP 5xx | Nguyễn Trung Hiếu | 4 | `STR-004` | `npm run build --workspace=apps/alert-service` |
| 7 | **`STR-006`** | Hiện thực khóa nguyên tử Redis (SET incident:{hash} 1 NX EX 60) & gom nhóm biến đếm incident_count trên PG | Nguyễn Trung Hiếu | 4 | `STR-005` | `Kiểm tra khóa Redis incident:* TTL 60s & bảng incidents` |
| 8 | **`STR-007`** | Thiết kế interface INotificationChannel (Strategy & Adapter Pattern) kèm cơ chế fallback khi lỗi kênh chính | Nguyễn Trung Hiếu | 3 | `STR-006` | `npm run build --workspace=apps/alert-service` |
| 9 | **`STR-008`** | Xây dựng TelegramChannel gọi HTTPS Telegram Bot API gửi tin nhắn khẩn kèm độ trễ & liên kết Deep-link | Nguyễn Trung Hiếu | 4 | `STR-007` | `Bắn 1 log FATAL kiểm tra payload/tin nhắn Telegram kèm Deep-link` |
| 10 | **`STR-009`** | Xây dựng EmailChannel (Nodemailer SMTP qua biến môi trường .env) gửi thông báo sự cố chi tiết | Nguyễn Trung Hiếu | 3 | `STR-007` | `npm run build --workspace=apps/alert-service` |
| 11 | **`STR-014`** | Khởi tạo apps/log-worker-service & cấu hình Kafka Consumer Group tối ưu thời gian Failover <= 15 giây | Nguyễn Văn Nghiệp | 3 | `STR-013`, `INF-004` | `npm run build --workspace=apps/log-worker-service` |
| 12 | **`STR-015`** | Hiện thực ILogParser & ParserFactory (Factory Method + Strategy) giải mã JSON, Nginx, Syslog & Multiline | Nguyễn Văn Nghiệp | 4 | `STR-014` | `Kiểm tra parse đủ 4 định dạng JSON, Nginx, Syslog, Multiline` |
| 13 | **`STR-016`** | Định tuyến 100% dòng log sai định dạng cú pháp sang Kafka topic dead-letter-queue & tăng biến đếm lỗi Redis | Nguyễn Văn Nghiệp | 3 | `STR-015` | `Bơm log lỗi cú pháp kiểm tra message vào topic dead-letter-queue` |
| 14 | **`STR-017`** | Xây dựng ElasticsearchBulkWriter gom lô (500 bản ghi / 1 giây) đẩy qua HTTP _bulk API vào chỉ mục logs-YYYY.MM.DD | Nguyễn Văn Nghiệp | 4 | `STR-015`, `INF-007` | `Invoke-RestMethod http://localhost:9200/logs-*/_count` |

### Đợt 5 (Sprint 4A — Tầng API Cốt lõi)
- **Mục tiêu đợt:** Xác thực JWT, RBAC 3 vai trò, Audit Log, Tìm kiếm toàn văn + Redis Cache 30s & API Sự cố
- **Khối lượng:** `6 Tasks` — `21 Story Points`

| Thứ tự | Mã Task | Tên công việc | Phụ trách | SP | Phụ thuộc bắt buộc | Cổng kiểm chứng hoàn thành |
| :---: | :---: | :--- | :--- | :-: | :--- | :--- |
| 1 | **`API-005`** | Xây dựng AuthModule với POST /api/v1/auth/login đối chiếu bcrypt và cấp phát Bearer JWT chứa thông tin vai trò | Vũ Anh Minh | 4 | `API-004` | `POST /api/v1/auth/login với admin/Admin@2026! trả HTTP 200 + JWT` |
| 2 | **`API-006`** | Xây dựng JwtAuthGuard & RolesGuard kiểm soát chặt quyền truy cập cho từng endpoint theo ma trận Bảng PL.1 | Vũ Anh Minh | 4 | `API-005` | `Gọi API không token trả 401; sai vai trò trả 403` |
| 3 | **`API-007`** | Xây dựng AuditService tự động ghi vết vào bảng audit_logs cho các thao tác đăng nhập & thay đổi quy tắc quản trị | Vũ Anh Minh | 3 | `API-006` | `Kiểm tra bản ghi mới sinh ra trong bảng audit_logs` |
| 4 | **`API-008`** | Xây dựng POST /api/v1/logs/search biên dịch Elasticsearch Query DSL đa chiều kèm date_histogram aggregation | Dương Việt Nam | 4 | `API-006`, `STR-017` | `POST /api/v1/logs/search trả hits + histogram` |
| 5 | **`API-009`** | Tích hợp cơ chế kiểm tra Cache Hit / Cache Miss trên Redis (SETEX search:{query_hash} 30) cho API tìm kiếm | Dương Việt Nam | 3 | `API-008` | `Gọi lặp POST /api/v1/logs/search xác nhận Redis key search:* TTL 30s` |
| 6 | **`API-010`** | Xây dựng GET /api/v1/incidents (lọc/phân trang) và PATCH /api/v1/incidents/:id/status cập nhật tiến độ xử lý | Nguyễn Trung Hiếu | 3 | `API-006`, `STR-006` | `GET /api/v1/incidents trả danh sách sự cố kèm incident_count` |

### Đợt 6 (Sprint 4B — Giao diện Điều tra)
- **Mục tiêu đợt:** Màn hình Login, Log Explorer (Histogram, Stack Trace, Deep-link <= 3 clicks) & Incidents
- **Khối lượng:** `4 Tasks` — `13 Story Points`

| Thứ tự | Mã Task | Tên công việc | Phụ trách | SP | Phụ thuộc bắt buộc | Cổng kiểm chứng hoàn thành |
| :---: | :---: | :--- | :--- | :-: | :--- | :--- |
| 1 | **`WEB-003`** | Xây dựng trang Đăng nhập (/login), lưu phiên JWT và điều hướng mặc định theo vai trò (Admin, SRE/Dev, Manager) | Dương Việt Nam | 3 | `WEB-002`, `API-006` | `npm run build --workspace=apps/web-dashboard` |
| 2 | **`WEB-004`** | Xây dựng giao diện Tra cứu Log toàn văn (/logs) với thanh tìm kiếm, bộ lọc đa chiều & biểu đồ Timeline Histogram | Dương Việt Nam | 4 | `WEB-003`, `API-009` | `npm run build --workspace=apps/web-dashboard` |
| 3 | **`WEB-005`** | Hiện thực dòng log mở rộng xem JSON/Stack Trace, đọc URL Deep-link từ Telegram & nút 1-click 'Filter by trace_id' | Dương Việt Nam | 3 | `WEB-004`, `STR-008` | `Mở URL Deep-link -> mở dòng log -> bấm Filter by trace_id (<= 3 clicks)` |
| 4 | **`WEB-006`** | Xây dựng giao diện Danh sách Sự cố (/incidents) hiển thị số lượng log trùng lặp gom nhóm & đổi trạng thái xử lý | Dương Việt Nam | 3 | `WEB-003`, `API-010` | `npm run build --workspace=apps/web-dashboard` |

### Đợt 7 (Sprint 5A — Báo cáo & Giám sát)
- **Mục tiêu đợt:** Hot-reload quy tắc 0s downtime, Cron Báo cáo PDF/Excel, ILM API & Pipeline Observability API
- **Khối lượng:** `9 Tasks` — `34 Story Points`

| Thứ tự | Mã Task | Tên công việc | Phụ trách | SP | Phụ thuộc bắt buộc | Cổng kiểm chứng hoàn thành |
| :---: | :---: | :--- | :--- | :-: | :--- | :--- |
| 1 | **`STR-010`** | Hiện thực subscriber lắng nghe Redis Pub/Sub (rules:updated) trên alert-service để nạp lại rule 0s downtime | Nguyễn Trung Hiếu | 4 | `STR-005`, `API-011` | `Cập nhật rule qua API -> alert-service nạp lại ngay 0s downtime` |
| 2 | **`API-011`** | Xây dựng GET/POST /api/v1/alert-rules & PUT /api/v1/alert-rules/:id kèm phát sự kiện Redis Pub/Sub rules:updated | Nguyễn Trung Hiếu | 3 | `API-007` | `POST/PUT /api/v1/alert-rules lưu PG + publish rules:updated` |
| 3 | **`API-012`** | Xây dựng BatchReportCronService chạy tổng hợp thống kê ngày độc lập trên Elasticsearch (0% chạm DB nghiệp vụ) | Nguyễn Văn Nghiệp | 4 | `API-006`, `STR-017` | `Trigger tổng hợp báo cáo ngày đọc độc lập từ Elasticsearch` |
| 4 | **`API-013`** | Hiện thực module sinh tệp báo cáo vận hành chuẩn định dạng PDF và Excel (.xlsx) kèm gửi thông báo email | Nguyễn Văn Nghiệp | 4 | `API-012` | `Sinh thành công tệp báo cáo PDF và Excel (.xlsx)` |
| 5 | **`API-014`** | Xây dựng GET /api/v1/reports/daily và GET /api/v1/reports/:id/export?format=pdf\|xlsx phục vụ 3 vai trò RBAC | Nguyễn Văn Nghiệp | 4 | `API-013` | `GET /api/v1/reports/daily & GET /api/v1/reports/:id/export?format=pdf\|xlsx` |
| 6 | **`API-015`** | Xây dựng endpoint truy vấn cấu hình chính sách csla-ilm-policy và kích hoạt mô phỏng nén Cold cho kiểm thử Demo | Nguyễn Văn Nghiệp | 3 | `API-006`, `INF-007` | `GET /api/v1/ilm/status trả cấu hình 4 tầng & thống kê nén` |
| 7 | **`API-016`** | Xây dựng KafkaLagCollector kết nối Kafka Admin API đọc offset hiện tại để tính Queue Backlog & tốc độ tiếp nhận | Vũ Anh Minh | 4 | `API-006`, `STR-004`, `STR-014` | `Đọc chính xác Kafka Consumer Lag (Queue Backlog) & events/min` |
| 8 | **`API-017`** | Xây dựng StorageHealthCollector đọc dung lượng đĩa/shard từ Elasticsearch Stats API và bộ đếm lỗi parse/DLQ từ Redis | Vũ Anh Minh | 4 | `API-006`, `STR-016`, `STR-017` | `Đọc dung lượng đĩa ES, tổng log sạch & bộ đếm DLQ` |
| 9 | **`API-018`** | Hoàn thiện endpoint GET /api/v1/observability/metrics kèm logic cảnh báo sức khỏe khi đĩa >= 80% hoặc nghẽn backlog | Vũ Anh Minh | 4 | `API-016`, `API-017` | `GET /api/v1/observability/metrics phản hồi đầy đủ JSON <= 10s` |

### Đợt 8 (Sprint 5B — Đóng gói Toàn hệ thống)
- **Mục tiêu đợt:** Giao diện Observability/Rules/Reports, Nginx Reverse Proxy (:3000) & Multi-stage Dockerfiles
- **Khối lượng:** `5 Tasks` — `14 Story Points`

| Thứ tự | Mã Task | Tên công việc | Phụ trách | SP | Phụ thuộc bắt buộc | Cổng kiểm chứng hoàn thành |
| :---: | :---: | :--- | :--- | :-: | :--- | :--- |
| 1 | **`INF-011`** | Cấu hình Nginx Reverse Proxy (infra/nginx/nginx.conf) mở cổng :3000 & thiết lập Rate Limiting | La Văn Hiến | 3 | `API-018`, `WEB-007`, `WEB-008`, `WEB-009` | `Truy cập http://localhost:3000 phục vụ SPA & proxy /api/v1/*` |
| 2 | **`INF-012`** | Viết Dockerfiles multi-stage (Node 20 Alpine) tối ưu kích thước image cho 3 dịch vụ NestJS, Web & Generator | La Văn Hiến | 2 | `INF-011`, `INF-010` | `docker compose up -d --build (tất cả container Up & RAM <= 5.2 GB)` |
| 3 | **`WEB-007`** | Xây dựng trang Dashboard Tổng quan & Pipeline Observability (/observability) tự động cập nhật mỗi <= 10 giây | Dương Việt Nam | 4 | `WEB-003`, `API-018` | `Trang /observability tự động cập nhật biểu đồ Recharts mỗi <= 10s` |
| 4 | **`WEB-008`** | Xây dựng giao diện Tạo/Sửa/Bật tắt quy tắc cảnh báo động (/rules) và bảng trực quan hóa 4 tầng chính sách ILM | Dương Việt Nam | 3 | `WEB-003`, `STR-010`, `API-015` | `Trang /rules tạo/sửa rule động & hiển thị chính sách 4 tầng ILM` |
| 5 | **`WEB-009`** | Xây dựng giao diện Báo cáo Ngày (/reports) hiển thị SLA %, Top dịch vụ/mã lỗi, nút tổng hợp ngay & tải PDF/Excel | Dương Việt Nam | 2 | `WEB-003`, `API-014` | `Trang /reports kích hoạt báo cáo & tải tệp PDF/Excel` |

### Đợt 9 (Sprint 6 — Kiểm thử Chương 5 & Nghiệm thu)
- **Mục tiêu đợt:** Tự động đo kiểm TC-F01..09 & TC-NFR01..06, chụp Hình 5.1–5.4, xuất số liệu & diễn tập Demo
- **Khối lượng:** `9 Tasks` — `26 Story Points`

| Thứ tự | Mã Task | Tên công việc | Phụ trách | SP | Phụ thuộc bắt buộc | Cổng kiểm chứng hoàn thành |
| :---: | :---: | :--- | :--- | :-: | :--- | :--- |
| 1 | **`INF-013`** | Viết script kiểm thử tự động 9 kịch bản chức năng Bảng 5.1 (TC-F01 đến TC-F09) | La Văn Hiến | 3 | `STR-011`, `STR-018`, `API-019` | `Chạy kiểm thử tự động đạt PASS cho TC-F01..TC-F09` |
| 2 | **`INF-014`** | Thực thi đo đạc hiệu năng độ trễ cảnh báo <= 30s (TC-NFR01) & chịu tải 100k/phút + Failover <= 15s (TC-NFR02) | La Văn Hiến | 3 | `INF-013` | `Đo thực tế TC-NFR01 (<= 30s) & TC-NFR02 (100k/phút, Failover <= 15s, 0% loss)` |
| 3 | **`INF-015`** | Đo cô lập tài nguyên Agent/DB (TC-NFR03), tải 50 tìm kiếm đồng thời p95 <= 3s (TC-NFR04) & 100% DLQ (TC-NFR05) | La Văn Hiến | 3 | `INF-013` | `Đo thực tế TC-NFR03 (Agent <= 150MB, 0% DB query), TC-NFR04 (p95 <= 3s), TC-NFR05 (100% DLQ)` |
| 4 | **`INF-016`** | Kiểm chứng tỷ lệ nén ILM >= 60%, Hot-reload 0s downtime, 100% PII masked (TC-NFR06) & xuất báo cáo số liệu | La Văn Hiến | 2 | `INF-014`, `INF-015` | `npm run verify:ch5 xuất trọn bộ bảng kết quả đo đạc Chương 5` |
| 5 | **`INF-017`** | Chụp bộ ảnh minh chứng Hình 5.1 – 5.4 và điền toàn bộ số đo thực tế vào Bảng 5.1, Bảng 5.2 & Phụ lục D | La Văn Hiến | 2 | `INF-016` | `Hoàn tất chụp Hình 5.1–5.4 và điền số liệu Bảng 5.1, 5.2, Phụ lục D` |
| 6 | **`INF-018`** | Điều phối chạy tích hợp End-to-End toàn nhóm, đối chiếu 5 kịch bản ATAM & diễn tập kịch bản thuyết trình Demo | Vũ Anh Minh | 3 | `INF-017` | `100% (64/64) tasks Hoàn thành, sẵn sàng bảo vệ học phần` |
| 7 | **`STR-011`** | Thiết lập Bot qua @BotFather, tối ưu độ trễ cảnh báo toàn trình <= 30s dưới bão tải & kiểm chứng TC-F03, TC-F04 | Nguyễn Trung Hiếu | 4 | `INF-012`, `STR-010` | `Nhận tin nhắn thật trên Telegram Bot trong <= 30s` |
| 8 | **`STR-018`** | Tinh chỉnh hiệu năng đọc/ghi song song nhiều phân vùng Kafka và phối hợp kiểm chứng TC-F02, TC-NFR02, TC-NFR05 | Nguyễn Văn Nghiệp | 3 | `INF-012`, `STR-016`, `STR-017` | `Chạy 2 replicas worker dưới tải 100k/phút không tràn RAM, 0% mất log` |
| 9 | **`API-019`** | Phối hợp kiểm thử phân quyền RBAC 3 vai trò (TC-F09), chỉ số Observability (TC-F08) và hiệu quả Redis Cache dưới tải cao | Vũ Anh Minh | 3 | `INF-012`, `API-018` | `Kiểm tra toàn bộ 8 endpoints Phụ lục C đúng RBAC & Cache 30s` |
