---
description: Quy tắc cục bộ cho giao diện apps/web-dashboard (React 18 + TailwindCSS + Recharts, 6 màn hình Bảng 3.12, luồng <= 3 clicks và chuẩn chụp Hình 5.1-5.4).
---

# AGENTS.md (`apps/web-dashboard/`) — Quy Tắc Giao Diện Web Dashboard

`apps/web-dashboard` là ứng dụng SPA xây dựng bằng **React 18 + TypeScript + Vite + TailwindCSS + Recharts**, giao tiếp qua cổng duy nhất `/api/v1/*` để chạy mượt sau Nginx Reverse Proxy (`http://localhost:3000`).

## 1. Đầy đủ 6 Màn hình Chuẩn Bảng 3.12 & Phân quyền RBAC

1. **Đăng nhập (`/login`):** Xác thực JWT, hiển thị nút điền nhanh 3 tài khoản mẫu phục vụ trình diễn Demo, điều hướng theo vai trò (`MANAGER` mặc định về `/reports`, `ADMIN` & `SRE_DEV` về `/observability`).
2. **Dashboard Tổng quan & Pipeline Observability (`/observability` — *Chụp Hình 5.1*):**
   - Polling `GET /api/v1/observability/metrics` định kỳ mỗi **5 giây (`<= 10s`)**.
   - Hiển thị thẻ KPI rõ nét và biểu đồ `Recharts` cho: *Tốc độ tiếp nhận (events/min)*, *Queue Backlog (Kafka Consumer Lag)*, *Số bản ghi DLQ & Tỷ lệ lỗi Parse (%)*, *Dung lượng đĩa Elasticsearch* và trạng thái sức khỏe các dịch vụ.
3. **Tra cứu Log toàn văn — Log Explorer (`/logs` — *Chụp Hình 5.2*):**
   - Thanh tìm kiếm từ khóa, bộ lọc `Host`, `Service`, `Severity`, `Trace ID`, `Khung thời gian` và biểu đồ cột **Timeline Histogram** (`Recharts`).
   - Hỗ trợ luồng điều tra **`<= 3 clicks` (`NFR-09`)**:
     - Tự động đọc query params trên URL (`?host=...&service=...&severity=...&trace_id=...`) từ **Deep-link Telegram** và chạy truy vấn ngay khi mở trang (*Click 1*).
     - Nhấp vào dòng log trên bảng bung ngay khung chi tiết JSON payload & `Stack Trace` (*Click 2*).
     - Nhấp nút **`"Filter by trace_id"`** ngay trong khung chi tiết để lọc toàn bộ chuỗi gọi dịch vụ liên quan (*Click 3*).
4. **Quản lý Sự cố (`/incidents`):** Hiển thị danh sách sự cố đã khử trùng lặp, nổi bật badge số lượng gom nhóm `incident_count` (ví dụ `100 logs gom nhóm`), cập nhật trạng thái (`OPEN`, `INVESTIGATING`, `RESOLVED`) và nút nhảy sang `/logs`.
5. **Quản trị Quy tắc Cảnh báo & Chính sách ILM (`/rules` — *Chụp Hình 5.4a*):** Chỉ mở cho `ADMIN` / `SRE_DEV`; cho phép tạo/sửa/bật tắt quy tắc cập nhật động `0s downtime` và bảng trực quan hóa 4 tầng Elasticsearch ILM (`Hot`, `Warm`, `Cold`, `Delete`).
6. **Báo cáo Vận hành Ngày (`/reports` — *Chụp Hình 5.4b*):** Hiển thị chỉ số cam kết `SLA (%)`, tỷ lệ lỗi, nút *"Tổng hợp báo cáo ngay"* và 2 nút tải xuống **`Tải PDF`** / **`Tải Excel`**.

## 2. Chất lượng Giao diện Phục vụ Minh chứng Báo cáo

- Giao diện thiết kế theo phong cách nền tảng Observability chuyên nghiệp (tương phản rõ cho mức lỗi `FATAL` đỏ đậm, `CRITICAL` cam, `WARN` vàng, `INFO` xanh dương), tiếng Việt rõ ràng, không tràn chữ và hiển thị đẹp ở độ phân giải Laptop `1366x768` – `1920x1080` để chụp ảnh báo cáo sắc nét.
