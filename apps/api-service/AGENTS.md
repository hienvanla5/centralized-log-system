---
description: Quy tắc cục bộ cho dịch vụ apps/api-service (NestJS Modular 3 lớp, Prisma PostgreSQL 6 bảng, Auth JWT/RBAC, Search Cache 30s, Cron Báo cáo PDF/Excel & Observability API).
---

# AGENTS.md (`apps/api-service/`) — Quy Tắc Tầng API, Quản Trị, Báo Cáo & Giám Sát

`apps/api-service` là cổng phục vụ nghiệp vụ người dùng, quản trị cấu hình, tổng hợp báo cáo định kỳ và cung cấp chỉ số tự quan sát đường ống.

## 1. Cấu trúc Modular 3 Lớp & CSDL PostgreSQL 16 (6 Bảng Chuẩn Bảng 3.9)

- Tổ chức mỗi phân hệ theo 3 lớp rõ ràng: `Controller` → `Service` → `Repository / External Client Adapter`.
- `prisma/schema.prisma` chỉ định nghĩa đúng **6 bảng quản trị**: `roles`, `users`, `alert_rules`, `incidents`, `daily_reports`, `audit_logs`.
- `prisma/seed.ts` phải khởi tạo idempotent (`upsert`) 3 vai trò (`ADMIN`, `SRE_DEV`, `MANAGER`), đúng **3 tài khoản mẫu Mục 5.1.2**:
  - `admin` / `Admin@2026!` (`ADMIN`)
  - `engineer` / `Eng@2026!` (`SRE_DEV`)
  - `manager` / `Mgr@2026!` (`MANAGER`)
  cùng các quy tắc cảnh báo mẫu (`FATAL Payment Timeout`, `CRITICAL DB Deadlock`, `HTTP 5xx Error`).

## 2. Hợp đồng 8 API Cốt lõi & Ma trận Phân quyền RBAC (Khớp Bảng PL.1)

Tiền tố toàn cục: `/api/v1`. Kiểm soát bằng `JwtAuthGuard` + `RolesGuard`:

| Endpoint | Quyền được phép | Ghi chú kỹ thuật bắt buộc |
| :--- | :--- | :--- |
| `POST /api/v1/auth/login` | Public | Trả `{ accessToken, user: { id, username, role } }`. |
| `POST /api/v1/logs/search` | `ADMIN`, `SRE_DEV` | Kiểm tra Redis `search:{sha256(body)}` (`TTL 30s`); truy vấn ES Query DSL + `date_histogram`; phản hồi `p95 <= 3s`. |
| `GET /api/v1/incidents` | Cả 3 vai trò | Hỗ trợ lọc trạng thái và trả `incident_count` gom nhóm (bổ sung `PATCH /:id/status` cho `ADMIN`, `SRE_DEV`). |
| `POST /api/v1/alert-rules` | `ADMIN`, `SRE_DEV` | `MANAGER` gọi phải trả **`HTTP 403`** (`TC-F09`). Ghi `audit_logs` + `PUBLISH rules:updated` lên Redis. |
| `PUT /api/v1/alert-rules/:id` | `ADMIN`, `SRE_DEV` | Ghi `audit_logs` + `PUBLISH rules:updated` lên Redis để `alert-service` hot-reload `0s downtime`. |
| `GET /api/v1/reports/daily` | Cả 3 vai trò | Trả danh sách báo cáo ngày (kèm `POST /api/v1/reports/generate` để kích hoạt tổng hợp ngay khi thuyết trình Demo). |
| `GET /api/v1/reports/:id/export` | Cả 3 vai trò | Tham số `?format=pdf` hoặc `?format=xlsx`, trả stream tải tệp hợp lệ chứa SLA % và Top 10 lỗi (`TC-F07`). |
| `GET /api/v1/observability/metrics` | `ADMIN`, `SRE_DEV` | Trả Kafka Consumer Lag (`Queue Backlog`), tốc độ `events/min`, tỷ lệ lỗi parse/DLQ và dung lượng đĩa ES (làm mới `<= 10s`). |

## 3. Ràng buộc Cô lập Dữ liệu Khi Chạy Báo cáo Lô (`TC-NFR03`)

- `BatchReportCronService` (`@Cron('0 1 * * *')`) **chỉ được đọc dữ liệu thống kê từ Elasticsearch** (aggregations trên `logs-*`), sau đó chỉ ghi 1 dòng metadata kết quả vào bảng `daily_reports`. Tuyệt đối không truy vấn phân tích log trên PostgreSQL.
