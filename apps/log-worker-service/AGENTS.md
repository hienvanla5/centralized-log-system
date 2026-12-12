---
description: Quy tắc cục bộ cho dịch vụ chuẩn hóa và lưu trữ apps/log-worker-service (Luồng Cold Path: Đa Parser, PII Masking, DLQ, Bulk Elasticsearch & Failover <= 15s).
---

# AGENTS.md (`apps/log-worker-service/`) — Quy Tắc Luồng Chuẩn Hóa & Ghi Lô (Cold Path)

`apps/log-worker-service` tiêu thụ nhật ký thô từ Kafka, chuẩn hóa về JSON Schema thống nhất, che giấu PII, cô lập log lỗi vào DLQ và ghi lô xuống Elasticsearch.

## 1. Cấu hình Consumer Group Đạt Failover `<= 15 Giây` (`TC-NFR02`)

- Dùng Consumer Group **`log-worker-cold-path-group`** hoàn toàn stateless để có thể chạy `docker compose up -d --scale log-worker-service=2`.
- Cấu hình KafkaJS consumer với thông số phát hiện crash nhanh:
  - `sessionTimeout: 9000` (9 giây)
  - `heartbeatInterval: 2500` (2.5 giây)
  - `rebalanceTimeout: 12000` (12 giây)
  nhằm đảm bảo khi tắt đột ngột 1 container worker giữa cơn bão 100.000 sự kiện/phút, Kafka tự động chuyển phân vùng sang worker còn sống trong **`<= 15 giây`** với **0% mất log**.

## 2. Chuỗi Xử lý Bắt buộc (Parse → Mask PII → Bulk ES / DLQ)

1. **Phân tích cú pháp (Factory Method + Strategy Pattern — Bảng 3.14):**
   - `ParserFactory` chọn đúng `ILogParser` cho 4 định dạng: Application JSON, Nginx Access/Error, Linux Syslog, và Multiline Stack-trace Exception.
   - Chuẩn hóa đầu ra khớp 100% `NormalizedLogDocument` từ `@csla/shared`.
2. **Ẩn danh thông tin nhạy cảm (`BR-04`):**
   - Bắt buộc gọi `PiiMasker.maskDocument(doc)` từ `@csla/shared` **trước** khi đưa bản ghi vào bộ đệm ghi Elasticsearch. Không có bất kỳ nhánh code nào được phép ghi dữ liệu chưa masking xuống đĩa.
3. **Cô lập 100% lỗi cú pháp vào Dead-Letter Queue (`BR-05`, `TC-NFR05`):**
   - Mọi bản ghi không khớp định dạng hoặc JSON hỏng phải được bắt `try/catch`, đóng gói `{ rawPayload, errorReason, failedAt }` gửi sang Kafka topic **`dead-letter-queue`**, đồng thời tăng bộ đếm Redis `INCR metrics:dlq_count`. Tuyệt đối không để tiến trình worker bị crash hoặc bỏ qua bản ghi lỗi.
4. **Ghi lô tối ưu I/O (`ElasticsearchBulkWriter`):**
   - Gom lô trong bộ nhớ và flush xuống chỉ mục ngày `logs-YYYY.MM.DD` qua Elasticsearch `_bulk` API khi đạt `500 bản ghi` hoặc sau mỗi `1000ms` (kèm tăng biến đếm `INCRBY metrics:ingested_count <n>` trên Redis phục vụ Observability).
