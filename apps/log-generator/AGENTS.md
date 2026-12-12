---
description: Quy tắc cục bộ cho công cụ giả lập sinh tải bão log apps/log-generator (100.000 sự kiện/phút và các kịch bản kiểm thử Chương 5 - La Văn Hiến).
---

# AGENTS.md (`apps/log-generator/`) — Quy Tắc Công Cụ Giả Lập Tải & Bão Lỗi

`apps/log-generator` là công cụ CLI chủ lực của **La Văn Hiến** để mô phỏng lưu lượng từ 100–500 máy chủ nguồn và kích hoạt chính xác 15 kịch bản kiểm thử Chương 5.

## 1. Hợp đồng Tham số Dòng lệnh (Khớp Phụ lục B Bước 4)

CLI phải tương thích trực tiếp với lệnh mẫu trong Báo cáo:
```powershell
npm run log-generator -- --rate=100000 --fatal-burst=true
```
và hỗ trợ đầy đủ các tham số điều khiển kiểm thử:
- `--rate=<events_per_min>` (mặc định `6000`, đỉnh `100000` tương đương ~`1667` sự kiện/giây).
- `--duration=<seconds>` (mặc định `60`; hoặc `--count=<total_events>` để bắn số lượng cố định phục vụ đếm kiểm chứng 0% mất log).
- `--mode=kafka|file` (mặc định `kafka` kết nối `KAFKA_BROKERS` / `localhost:29092`; chế độ `file` ghi dòng log thô vào `infra/sample-logs/server.log` để Fluent Bit thu thập phục vụ **`TC-F01`**).
- `--fatal-burst=true` & `--duplicates=100`: Bắn dồn dập 100 sự kiện `FATAL` giống hệt nhau (cùng `service_name=payment-service`, `host=srv-payment-01`, `error_code=ERR_PAYMENT_GATEWAY_TIMEOUT`) trong `< 10 giây` để kiểm chứng khử trùng lặp Redis (**`TC-F03`, `TC-F04`**) và đo độ trễ Telegram (**`TC-NFR01`**).
- `--pii-sample=true`: Bơm tập mẫu đủ 3 định dạng (JSON, Nginx, Syslog) có chứa password, Bearer JWT, email, SĐT thật để kiểm chứng **`TC-F02` / `TC-NFR06`**.
- `--malformed-rate=<0..1>` (ví dụ `0.10`): Cố tình bơm đúng tỷ lệ % bản ghi hỏng cấu trúc (truncated JSON / binary garbage) để kiểm chứng **`TC-NFR05`** (100% vào `dead-letter-queue`).

## 2. Kỹ thuật Đạt Thông lượng >= 100.000 Events/Phút & Chống Lệch Partition

- **Gửi theo lô bất đồng bộ (Micro-batching):** Không gọi `producer.send()` từng thông điệp đơn lẻ ở chế độ tải cao. Gom lô `200–500` messages mỗi `100–200ms` (`acks: 1`) để dễ dàng đạt `> 100.000 events/phút` trên máy cá nhân mà tốn rất ít CPU.
- **Khóa phân vùng cân bằng (`R2` Bảng 4.4):** Đặt message `key = "${service_name}:${host}"` trên tập 100–500 cặp host/service giả lập để dữ liệu phân bổ đều trên cả 3 partitions của `raw-logs`, đồng thời giữ nguyên thứ tự thời gian trên từng host.
- **Đo kiểm minh bạch:** In tóm tắt định kỳ mỗi giây và bảng tổng kết cuối phiên (`Tổng số gửi`, `Hợp lệ`, `Lỗi cú pháp`, `FATAL`, `Thông lượng trung bình events/min`, `Timestamp bắt đầu/kết thúc UTC`).
