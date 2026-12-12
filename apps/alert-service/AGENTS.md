---
description: Quy tắc cục bộ cho dịch vụ cảnh báo thời gian thực apps/alert-service (Luồng Hot Path <= 30s, khử trùng lặp Redis TTL 60s, Telegram Bot & Hot-Reload quy tắc).
---

# AGENTS.md (`apps/alert-service/`) — Quy Tắc Luồng Cảnh Báo Nhanh (Hot Path)

`apps/alert-service` đảm nhiệm luồng **Hot Path** phát hiện sự cố nghiêm trọng và phát cảnh báo khẩn trong vòng **`<= 30 giây` (p99)**.

## 1. Luồng Tiêu thụ Độc lập Trên RAM (`ADR-02`)

- Sử dụng Kafka Consumer Group riêng biệt **`alert-hot-path-group`** đọc trực tiếp từ topic `raw-logs`.
- Giải mã nhanh trên bộ nhớ RAM để trích xuất `timestamp`, `host`, `service_name`, `severity`, `error_code`, `trace_id`, `message` (chấp nhận cả log JSON lẫn text thô có chứa mức `FATAL`/`CRITICAL`), **tuyệt đối không phụ thuộc vào `log-worker-service` hay Elasticsearch**.

## 2. Khử Trùng Lặp Nguyên Tử Trên Redis (`SET NX EX 60` — Hình 3.6)

Khi dòng log khớp một `AlertRule` đang bật (`is_enabled = true`), bắt buộc thực thi đúng trình tự nguyên tử sau:
1. Sinh khóa định danh sự cố: `incident:${rule.id}:${service_name}:${error_code || severity}`.
2. Gọi lệnh Redis nguyên tử: `SET <lockKey> <incidentId> NX EX 60` (hoặc theo `window_seconds` của rule, mặc định `60` giây).
3. **Nhánh `OK` (Chưa có khóa trong 60s qua):**
   - Tạo bản ghi mới trong bảng `incidents` của PostgreSQL (`incident_count = 1`, `status = 'OPEN'`).
   - Ghi nhận độ trễ phát hiện `latencyMs = Date.now() - originTimestampMs`.
   - Gọi ngay bộ điều phối `INotificationChannel` để bắn cảnh báo qua **Telegram Bot** / **Email SMTP**.
4. **Nhánh `NULL` (Đã tồn tại khóa trong cửa sổ 60s):**
   - Chỉ tăng biến đếm `incident_count = incident_count + 1` cho sự cố đang mở tương ứng trên PostgreSQL.
   - **Không gửi thêm bất kỳ tin nhắn nào** ra Telegram/Email (**`TC-F04`**).

## 3. Mẫu Thiết kế Kênh Cảnh báo & Liên kết Deep-link (`<= 3 Clicks`)

- Áp dụng **Strategy + Adapter Pattern** qua interface `INotificationChannel` (`TelegramChannel`, `EmailChannel`) theo Bảng 3.14.
- Nội dung tin nhắn **Telegram Bot** phải đính kèm **Deep-link** trỏ thẳng về màn hình Log Explorer đã gắn sẵn query params:
  `http://localhost:3000/logs?host=<host>&service=<service_name>&severity=<severity>&trace_id=<trace_id>`
  giúp kỹ sư hoàn tất điều tra trong `<= 3 clicks` (**`NFR-09`**).
- Nếu chưa cấu hình `TELEGRAM_BOT_TOKEN` thật trong `.env`, ghi log JSON cảnh báo rõ ràng (kèm `latencyMs` và `deepLink`) mà không ném lỗi làm dừng consumer; nếu Telegram gặp lỗi mạng và đã cấu hình SMTP, tự động fallback sang `EmailChannel` (`R5`).

## 4. Cập nhật Nóng Quy tắc Cảnh báo (`0s Downtime`)

- `RuleEngineService` giữ danh sách `alert_rules` trong RAM và đăng ký lắng nghe kênh Redis Pub/Sub **`rules:updated`**. Khi nhận tín hiệu từ `api-service`, nạp lại danh sách quy tắc từ PostgreSQL ngay lập tức mà không dừng tiến trình Kafka Consumer (**`TC-F09`, `TC-NFR06`**).
