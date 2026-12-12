---
name: ch5-benchmark-verify
description: >-
  Use this skill when implementing or running Chapter 5 verification tests (TC-F01 through TC-F09
  and TC-NFR01 through TC-NFR06), operating apps/log-generator for stress/chaos tests, collecting
  quantitative metrics for Tables 5.1 and 5.2, or preparing screenshots Figures 5.1 to 5.4.
---

# Chapter 5 Automated Testing, Benchmarking & Evidence Guide

Quy trình chuẩn dành riêng cho phần trách nhiệm **Chương 5 của La Văn Hiến** để đo đạc khách quan 15 kịch bản kiểm thử và xuất bảng số liệu thực tế điền vào Báo cáo.

## 1. Bảng Ánh xạ Lệnh Kiểm chứng Nhanh (15 Test Cases)

| Nhóm kiểm thử | Mã Test Case | Kịch bản kích hoạt (`log-generator` / API) | Tiêu chí PASS bắt buộc |
| :--- | :--- | :--- | :--- |
| **Thu thập & Buffer** | `TC-F01` | Pause Kafka 30s + `--mode=file --count=500` -> Unpause | Đủ `500/500` bản ghi được đẩy bù sau khi mở lại mạng. |
| **PII & Chuẩn hóa** | `TC-F02`, `TC-NFR06` | `--pii-sample=true` (Nginx/Syslog/JSON) | 9 trường chuẩn Bảng 3.10; `100%` mật khẩu/token/email/SĐT thành `***`. |
| **Hot Path & Dedup** | `TC-F03`, `TC-F04`, `TC-NFR01` | `--fatal-burst=true --duplicates=100` | Tạo 1 Incident (`incident_count = 100`), gửi đúng **1 tin Telegram**, độ trễ `p99 <= 30s`. |
| **ILM & Lưu trữ** | `TC-F05`, `TC-NFR06` | Kiểm tra policy `csla-ilm-policy` & so sánh shard `best_compression` | Đủ 4 pha Hot/Warm/Cold/Delete; tỷ lệ nén dữ liệu cũ `>= 60%`. |
| **Tìm kiếm & Clicks** | `TC-F06`, `TC-NFR04` | Bắn đồng thời 50 requests `POST /api/v1/logs/search` | Phản hồi `p95 <= 3 giây`; đi từ Deep-link Telegram tới lọc `trace_id` `<= 3 clicks`. |
| **Báo cáo & Cô lập** | `TC-F07`, `TC-NFR03` | Trigger báo cáo ngày + tải PDF/Excel + `docker stats fluent-bit` | Xuất file PDF & `.xlsx` hợp lệ; Agent `CPU <= 3%`, `RAM <= 150 MB`; `0%` query DB nghiệp vụ. |
| **Observability & DLQ** | `TC-F08`, `TC-NFR05` | Bơm `10.000` log với `--malformed-rate=0.10` | Metrics `/observability/metrics` làm mới `<= 10s`; đúng `1.000` bản ghi hỏng vào `dead-letter-queue`. |
| **RBAC & Hot-Reload** | `TC-F09`, `TC-NFR06` | `MANAGER` gọi `POST /api/v1/alert-rules`; `ADMIN` sửa rule khi đang chạy | `MANAGER` nhận **`HTTP 403`**; `ADMIN` sửa rule áp dụng ngay `0s downtime`. |
| **Bão 100k & Failover** | `TC-NFR02` | Scale `log-worker-service=2` + `--rate=100000` + `docker kill` 1 worker | Rebalance phân vùng hoàn tất `<= 15 giây`; tổng `ES + DLQ` khớp `100%` số gửi (`0% mất log`). |

## 2. Quy trình Chạy Bộ Đo Kiểm Tự động & Xuất Báo cáo

1. Đảm bảo toàn bộ cụm Docker Compose đang `Up (healthy)` và `.env` đã điền `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` (nếu cần chụp tin nhắn thật trên điện thoại).
2. Kích hoạt bộ kiểm thử tự động tổng hợp:
   ```powershell
   npm run verify:ch5
   ```
3. Kiểm tra tệp kết quả sinh ra tại `docs/Ket-qua-kiem-thu-Chuong-5.md`:
   - Tệp này phải xuất sẵn **2 bảng Markdown có định dạng khớp hệt Bảng 5.1 và Bảng 5.2** chứa con số đo thực tế trên máy (`ms`, `events/min`, `MB`, `% nén`, `HTTP status`) để copy trực tiếp sang `docs/Báo cáo KTVTKPM.docx`.

## 3. Danh mục 4 Ảnh Chụp Minh Chứng Bắt buộc (Mục 5.1.3)

- **Hình 5.1:** Trang `http://localhost:3000/observability` ngay trong lúc đang chạy `npm run log-generator -- --rate=100000` (thấy rõ tốc độ tiếp nhận vọt lên ~100k/phút và biểu đồ Queue Backlog).
- **Hình 5.2:** Trang `http://localhost:3000/logs` hiển thị biểu đồ Timeline Histogram và 1 dòng log `FATAL` đang mở bung khung JSON + Stack Trace + nút `Filter by trace_id`.
- **Hình 5.3:** Ảnh chụp cửa sổ **Telegram** nhận đúng 1 tin nhắn cảnh báo lỗi `FATAL` (kèm thông tin gom nhóm khử trùng lặp và liên kết Deep-link) đối chiếu với màn hình `/incidents` hiển thị `incident_count = 100`.
- **Hình 5.4:** Ảnh ghép hoặc 2 khung màn hình `/rules` (cấu hình quy tắc động + 4 tầng ILM) và `/reports` (danh sách báo cáo ngày SLA % + tệp PDF/Excel vừa tải về).
