# Kết Quả Kiểm Thử Tự Động & Đo Đạc Thực Nghiệm Chương 5 (CSLA — Đề tài 78219)

> **Người thực hiện:** La Văn Hiến  
> **Thời điểm chạy kiểm chứng:** 2026-12-13T03:06:02.714Z → 2026-12-13T03:08:20.161Z  
> **Công cụ đo tự động:** `npm run verify:ch5` (`scripts/verify-ch5.ts`) chạy trực tiếp trên cụm Docker Compose đầy đủ tại `http://localhost:3000`  
> **Tổng kết nghiệm thu:** **15/15 kịch bản ĐẠT (PASS)** | Tổng RAM toàn cụm container: **1.52 GB** (Trần định mức `mem_limit`: **3.90 GB** ≤ 5.2 GB — PASS `CSLA-01-AC-01`)

---

## 1. Bảng 5.1 — Kết quả Kiểm thử Chức năng (`TC-F01` đến `TC-F09`)

> Bảng chuẩn hóa sẵn sàng sao chép trực tiếp vào **Mục 5.2.1 (Bảng 5.1)** của `docs/Báo cáo KTVTKPM.docx`.

| Mã TC (Ánh xạ) | Tên kịch bản kiểm thử | Dữ liệu đầu vào / Thao tác | Kết quả kỳ vọng | Bằng chứng đo thực tế | Trạng thái |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **TC-F01 (FR-01)** | Thu thập & đệm đĩa cục bộ Fluent Bit khi gián đoạn Kafka 30s | Pause container csla-kafka 30s + log-generator --mode=file --count=500 -> Unpause | Đệm đĩa <= 500 MB & tự đẩy bù đủ 500/500 bản ghi (100%) | Pause Kafka 30.1s; Fluent Bit đọc & đệm 500/500 dòng (fs_chunks=0, limit 500MB); đẩy bù đủ 500/500 bản ghi vào ES (Kafka +500) sau 3.3s | **ĐẠT (PASS)** |
| **TC-F02 (FR-02)** | Chuẩn hóa đa định dạng (9 trường) & Che giấu 100% PII | log-generator --pii-sample=true (JSON, Nginx, Syslog, Multiline) | Đủ 9 trường chuẩn Bảng 3.10; 100% PII -> ***; raw_masked=true | Bóc tách đủ 4/4 định dạng (json, multiline, nginx, syslog), 4/4 bản ghi đủ 9 trường, raw_masked=true (4/4), rò rỉ PII=0 (100% masked) | **ĐẠT (PASS)** |
| **TC-F03 (FR-03)** | Phát hiện lỗi FATAL tức thời trên RAM (Hot Path) & tạo Incident | 1 sự kiện JSON severity=FATAL, error_code=ERR_PAYMENT_GATEWAY_TIMEOUT | alert-service nhận diện ngay trên RAM & tạo bản ghi incidents trên PostgreSQL | Phát hiện trên RAM & tạo Incident dd5ad00b (error=ERR_PAYMENT_GATEWAY_TIMEOUT_F03_0B8CD9, status=OPEN) trong 710 ms | **ĐẠT (PASS)** |
| **TC-F04 (FR-04)** | Khử trùng lặp nguyên tử Redis (TTL 60s) & Gửi Telegram Bot | log-generator --fatal-burst=true --duplicates=100 trong <10s | Gửi đúng 1 tin nhắn Telegram; chặn 99 lần trùng; incident_count = 100 | 100 log trùng -> gửi đúng 1 tin Telegram (MsgId=57, latency=347 ms); chặn 99 lần trùng; incident_count=100 | **ĐẠT (PASS)** |
| **TC-F05 (FR-05)** | Lưu trữ phân tầng 4 pha ILM & Nén Cold best_compression >= 60% | GET /api/v1/ilm/status & POST /api/v1/ilm/simulate-cold (20.000 docs) | Đủ 4 pha Hot/Warm/Cold/Delete (90d); read-only; tỷ lệ nén >= 60% | Policy csla-ilm-policy đủ 4 pha (Hot/Warm/Cold/Delete 90d); nén Cold (20,000 docs) đạt 72.03% (codec=best_compression, readOnly=true) | **ĐẠT (PASS)** |
| **TC-F06 (FR-06)** | Tìm kiếm toàn văn đa chiều, Lọc trace_id & Biểu đồ Timeline Histogram | POST /api/v1/logs/search (query='TIMEOUT', host='srv-payment-01', service='payment-service') | Trả về đúng tập bản ghi khớp bộ lọc, hiển thị Histogram & lọc chính xác trace_id | Tìm thấy 703 bản ghi khớp (100% đúng host & service), Histogram=14 buckets (23 ms); lọc trace_id trả đủ 100 dòng | **ĐẠT (PASS)** |
| **TC-F07 (FR-07)** | Tổng hợp báo cáo định kỳ theo lô (Batch) & Xuất PDF/Excel | POST /api/v1/reports/generate & GET /api/v1/reports/:id/export?format=pdf,xlsx | Tính đúng SLA %, Top 10 lỗi, 0% query DB nghiệp vụ; tải hợp lệ PDF (%PDF) & Excel (PK) | Tổng hợp 44,525 logs (SLA=84.21%, ErrorRate=15.79%, Top=10 mã lỗi, DB queries=0) trong 36 ms; PDF=4562 B, XLSX=9746 B | **ĐẠT (PASS)** |
| **TC-F08 (FR-08)** | Giám sát sức khỏe nội tại đường ống (Pipeline Observability <= 10s) | GET /api/v1/observability/metrics (2 chu kỳ liên tiếp cách nhau 6 giây) | Cập nhật Kafka Consumer Lag, events/min, tỷ lệ lỗi DLQ & đĩa ES mỗi <= 10 giây | Chu kỳ làm mới=5.00s (<= 10s, interval=5s); Lag=0; DLQ=1060; ES Disk=6.62%; 4/4 dịch vụ Healthy | **ĐẠT (PASS)** |
| **TC-F09 (FR-09)** | Cập nhật nóng quy tắc cảnh báo (0s downtime) & Phân quyền RBAC 403 | MANAGER gọi POST /api/v1/alert-rules -> 403; ADMIN tạo/xóa rule qua Redis Pub/Sub rules:updated | MANAGER nhận HTTP 403 Forbidden; alert-service hot-reload 0s downtime không restart | MANAGER bị chặn HTTP 403 Forbidden; ADMIN cập nhật nóng nạp lại 4 rules trong 3 ms (0s downtime, container restart=0) | **ĐẠT (PASS)** |

---

## 2. Bảng 5.2 — Kết quả Kiểm thử Thuộc tính Chất lượng (`TC-NFR01` đến `TC-NFR06`)

> Bảng chuẩn hóa sẵn sàng sao chép trực tiếp vào **Mục 5.2.2 (Bảng 5.2)** của `docs/Báo cáo KTVTKPM.docx`.

| Mã TC (Ánh xạ) | Kịch bản đo đạc & Công cụ sử dụng | Ngưỡng đạt yêu cầu | Kết quả đo thực tế | Đánh giá |
| :--- | :--- | :--- | :--- | :---: |
| **TC-NFR01 (NFR-01, QAS-01)** | Bắn 20 sự kiện FATAL riêng biệt dưới tải nền 6.000 events/phút & đo Telegram API latency | ≤ 30 giây (p99) | 20/20 tin Telegram thành công — p50=1.38s, p95=4.67s, p99=7.55s (7553 ms <= 30s), avg=2164 ms | **ĐẠT (PASS)** |
| **TC-NFR02 (NFR-02/05, QAS-02)** | Scale log-worker-service=2 + --rate=100000 --count=30000 + docker kill replica #2 | ≥ 100.000 events/phút; Failover ≤ 15s; 0% mất log | Tốc độ đỉnh 100,323 events/phút (30,000 events); Failover sang worker sống=9.59s (9589 ms <= 15s, chiếm đủ [0,1,2]); ES ghi đủ 30,000/30,000 (mất 0%) | **ĐẠT (PASS)** |
| **TC-NFR03 (NFR-03, QAS-04)** | Stream file logs + Trigger Batch Report + docker stats + PostgreSQL pg_stat_activity | Fluent Bit CPU ≤ 3%, RAM ≤ 150 MB; 0% query DB nghiệp vụ; Báo cáo < 45 phút | Fluent Bit CPU=0.27% (<= 3%), RAM=9.89 MB (<= 150 MB); PostgreSQL đúng 6 bảng quản trị & 0% query phân tích log; Báo cáo lô hoàn tất trong 0.13s (< 45p); Tổng RAM toàn cụm=1.52 GB (<= 5.2 GB) | **ĐẠT (PASS)** |
| **TC-NFR04 (NFR-02/09, QAS-04)** | 50 concurrent POST /api/v1/logs/search qua Nginx :3000 + kiểm chứng Deep-link Telegram | ≤ 3s (p95); 50/50 HTTP 200; ≤ 3 clicks từ Deep-link tới lọc trace_id | 50/50 HTTP 200 (wall=270 ms, Redis Cache Hit=40/50) — p50=191 ms, p95=257 ms (0.26s <= 3s), p99=262 ms, max=262 ms; Deep-link <= 3 clicks (Click 1 mở link -> Click 2 mở Stack Trace -> Click 3 lọc trace_id) | **ĐẠT (PASS)** |
| **TC-NFR05 (NFR-06, QAS-05)** | log-generator --count=10000 --rate=100000 --malformed-rate=0.10 (1.000 hỏng / 9.000 sạch) | Metrics cập nhật ≤ 10s; đúng 1.000/1.000 (100%) log hỏng vào DLQ, 9.000 vào ES, 0 crash | Observability phát hiện tăng lỗi DLQ sau 6.21s (<= 10s); DLQ hứng chính xác 1,000/1,000 (100%) bản ghi hỏng; ES nhận đủ 9,000/9,000 bản ghi sạch; Worker crash=0 | **ĐẠT (PASS)** |
| **TC-NFR06 (NFR-07/08, QAS-03)** | Kiểm chứng nén Cold best_compression + Hot-reload dưới tải + Quét toàn bộ chỉ mục logs-* trên ES | Nén ILM ≥ 60%; 0s downtime; 100% tài liệu trên ES được masking PII (0 rò rỉ) | Nén Cold ILM=72.03% (>= 60%); Hot-reload=4 ms (0s downtime); Quét toàn bộ 104,297 tài liệu trên ES -> 100% PII masked (unmasked=0, rò rỉ=0) | **ĐẠT (PASS)** |

---

## 3. Đối chiếu 5 Kịch bản Đánh giá Kiến trúc ATAM (Chương 4 — Bảng 4.2a → 4.2e)

| Kịch bản ATAM | Thuộc tính chất lượng (QAS) | Chiến thuật kiến trúc kiểm chứng | Kết quả thực nghiệm trên bản Demo | Kết luận |
| :--- | :--- | :--- | :--- | :---: |
| **Bảng 4.2a (Kịch bản 1)** | `QAS-01`: Độ trễ cảnh báo lỗi nghiêm trọng ≤ 30 giây | Tách Hot Path RAM độc lập (`ADR-02`), Redis `SET NX EX 60` | 20/20 tin Telegram thành công — p50=1.38s, p95=4.67s, p99=7.55s (7553 ms <= 30s), avg=2164 ms | **ĐẠT** |
| **Bảng 4.2b (Kịch bản 2)** | `QAS-02`: Bão 100.000 log/phút & Sập 1 Worker (Failover ≤ 15s, 0% mất log) | Kafka KRaft 3 partitions + Stateless Consumer Group + Idempotent ES `_id` | Tốc độ đỉnh 100,323 events/phút (30,000 events); Failover sang worker sống=9.59s (9589 ms <= 15s, chiếm đủ [0,1,2]); ES ghi đủ 30,000/30,000 (mất 0%) | **ĐẠT** |
| **Bảng 4.2c (Kịch bản 3)** | `QAS-03`: Quy mô 100–1.000 máy chủ, ILM nén ≥ 60% & 100% PII masked | Index `logs-YYYY.MM.DD`, 4-Tier ILM `best_compression`, `PiiMasker` tuyến tính | Nén Cold ILM=72.03% (>= 60%); Hot-reload=4 ms (0s downtime); Quét toàn bộ 104,297 tài liệu trên ES -> 100% PII masked (unmasked=0, rò rỉ=0) | **ĐẠT** |
| **Bảng 4.2d (Kịch bản 4)** | `QAS-04`: Báo cáo trước 07:00 sáng, 0% query DB nghiệp vụ & p95 Search ≤ 3s | Cô lập kho ES với PostgreSQL 6 bảng quản trị (`BR-01`), Redis Search Cache 30s | Fluent Bit CPU=0.27% (<= 3%), RAM=9.89 MB (<= 150 MB); 0% query DB nghiệp vụ; Báo cáo lô 0.13s (< 45p); 50/50 HTTP 200 — p95=257 ms (0.26s <= 3s); Deep-link <= 3 clicks | **ĐẠT** |
| **Bảng 4.2e (Kịch bản 5)** | `QAS-05`: Quan sát nội tại Pipeline ≤ 10s & Cô lập 100% log hỏng tại DLQ | `KafkaLagCollector` + `StorageHealthCollector` (5s tick) + Kafka topic `dead-letter-queue` | Observability phát hiện tăng lỗi DLQ sau 6.21s (<= 10s); DLQ hứng chính xác 1,000/1,000 (100%) bản ghi hỏng; ES nhận đủ 9,000/9,000 bản ghi sạch; Worker crash=0 | **ĐẠT** |

---

## 4. Phụ lục D — Số liệu Tài nguyên Cụm Docker (`CSLA-01-AC-01`) & Ảnh Minh chứng (Hình 5.1 – 5.4)

### 4.1. Thống kê Tài nguyên Thực tế Các Container (`docker stats --no-stream`)

| Container | CPU % | RAM Thực tế | Giới hạn `mem_limit` | Tỷ lệ chiếm dụng |
| :--- | :---: | :---: | :---: | :---: |
| `csla-alert-service` | 3.50% | 57.7 MB | 256 MB | 22.5% |
| `csla-api-service` | 2.77% | 106.2 MB | 384 MB | 27.7% |
| `csla-elasticsearch` | 0.32% | 848.0 MB | 1536 MB | 55.2% |
| `csla-fluent-bit` | 0.27% | 9.9 MB | 150 MB | 6.6% |
| `csla-kafka` | 1.72% | 396.8 MB | 768 MB | 51.7% |
| `csla-log-worker-service-1` | 3.61% | 56.4 MB | 384 MB | 14.7% |
| `csla-nginx` | 0.00% | 13.7 MB | 128 MB | 10.7% |
| `csla-postgres` | 0.00% | 49.8 MB | 256 MB | 19.4% |
| `csla-redis` | 0.42% | 17.8 MB | 128 MB | 13.9% |
| **TỔNG TOÀN CỤM (9 containers)** | — | **1556.2 MB (1.52 GB)** | **3.90 GB** | **PASS ≤ 5.2 GB** |

### 4.2. Danh mục Ảnh Chụp Minh Chứng (Mục 5.1.3 & Phụ lục D)

- **Hình 5.1 — Trang Pipeline Observability (`/observability`):** [fig-5-1-observability.png](./screenshots/fig-5-1-observability.png) — Hiển thị tốc độ tiếp nhận trực tiếp (`events/min`), Queue Backlog (Kafka Consumer Lag), tỷ lệ lỗi parse/DLQ và % ổ đĩa Elasticsearch làm mới tự động mỗi 5 giây.
- **Hình 5.2 — Trang Tra cứu Nhật ký Tương tác (`/logs` — Log Explorer):** [fig-5-2-log-explorer.png](./screenshots/fig-5-2-log-explorer.png) — Hiển thị biểu đồ Timeline Histogram, dòng log `FATAL` đang mở bung JSON + Stack Trace (`raw_masked: true`) và nút lọc `Filter by trace_id` (`<= 3 clicks`).
- **Hình 5.3 — Quản lý Sự cố Khử Trùng Lặp (`/incidents`) & Cảnh báo Telegram Bot:** [fig-5-3-incidents-dedup.png](./screenshots/fig-5-3-incidents-dedup.png) — Minh họa 100 log lỗi `FATAL` trùng lặp trong 10 giây được gom thành **1 sự cố duy nhất (`incident_count = 100`)** và gửi đúng **1 tin nhắn Telegram thật** kèm Deep-link điều tra.
- **Hình 5.4a — Cấu hình Quy tắc Động (0s downtime) & Vòng đời 4 Tầng ILM (`/rules`):** [fig-5-4a-rules-ilm.png](./screenshots/fig-5-4a-rules-ilm.png) — Bảng CRUD `alert_rules` cập nhật nóng qua Redis Pub/Sub và kết quả mô phỏng nén Cold `best_compression` đạt `>= 60%`.
- **Hình 5.4b — Báo cáo Vận hành Định kỳ SLA % & Xuất PDF/Excel (`/reports`):** [fig-5-4b-daily-reports.png](./screenshots/fig-5-4b-daily-reports.png) — Biểu đồ Top 10 mã lỗi, bảng SLA từng dịch vụ, khẳng định `0% truy vấn DB nghiệp vụ` và tải tệp PDF/Excel hợp lệ.
