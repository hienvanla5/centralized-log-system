---
description: Quy tắc cục bộ cho giao diện apps/web-dashboard (React 18 + TailwindCSS + Recharts theo phong cách Hybrid Neumorphism Soft UI, 6 màn hình Bảng 3.12, luồng <= 3 clicks và chuẩn chụp Hình 5.1-5.4).
---

# AGENTS.md (`apps/web-dashboard/`) — Quy Tắc Giao Diện Web Dashboard (Soft UI)

`apps/web-dashboard` là ứng dụng SPA xây dựng bằng **React 18 + TypeScript + Vite + TailwindCSS + Recharts**, giao tiếp qua cổng duy nhất `/api/v1/*` để chạy mượt sau Nginx Reverse Proxy (`http://localhost:3000`).

> **Bắt buộc kích hoạt Skill thiết kế:** Trước khi khởi tạo hoặc chỉnh sửa bất kỳ màn hình/component nào từ `WEB-002` → `WEB-009`, Agent **phải đọc** [csla-soft-ui/SKILL.md](../../.agents/skills/csla-soft-ui/SKILL.md) và áp dụng đúng bộ token trong [references/design-tokens.md](../../.agents/skills/csla-soft-ui/references/design-tokens.md).

## 1. Hệ thống Thiết kế Bắt buộc: Hybrid Neumorphism Soft UI

- **Bề mặt & Bóng kép thống nhất:**
  - Nền tổng thể: `#EBF0F6` (`bg-neu-bg`); thẻ nổi: `#EFF4FA` (`neu-card` với `shadow-neu-md` + viền sáng `border-white/80`); khung lõm cho ô tìm kiếm, bộ lọc và hộp Stack Trace: `#E4EBF3` (`neu-inset` với `shadow-neu-inset`).
  - Hiệu ứng nhấn nút mượt `150ms ease-out` chuyển sang `shadow-neu-pressed`, luôn giữ vòng focus bàn phím rõ (`focus-visible:ring-2`).
- **Tương phản WCAG 2.2 AA & Typography chuẩn Tiếng Việt:**
  - Font UI: **`Be Vietnam Pro`** | Font dữ liệu log, timestamp, KPI, `trace_id`, Stack Trace: **`JetBrains Mono`** + `tabular-nums`.
  - Màu chữ chính `#0F172A`, chữ phụ `#334155`, màu chủ đạo CSLA `#1F4E78` (Navy) & `#0F766E` (Teal).
  - Các nhãn mức lỗi (`FATAL`, `CRITICAL`, `ERROR`, `WARN`, `INFO`) dùng badge có viền mảnh + chữ đậm tương phản `>= 4.5:1` + biểu tượng đi kèm (không chỉ dùng màu sắc).
- **Biểu đồ Recharts:** Dùng thống nhất bộ màu `CSLA_CHART_COLORS` và tooltip nổi mềm `SOFT_UI_TOOLTIP_STYLE` trong `src/theme/charts.ts`, luôn bọc trong `<ResponsiveContainer>` để không vỡ khung ở `1366×768` và `1920×1080`.

## 2. Đầy đủ 6 Màn hình Chuẩn Bảng 3.12 & Phân quyền RBAC

1. **Đăng nhập (`/login` — `WEB-003`):** Card Soft UI `shadow-neu-lg` đặt giữa màn hình, form `.neu-input`, nút điền nhanh 3 tài khoản mẫu Demo (`admin`, `engineer`, `manager`), điều hướng theo vai trò (`MANAGER` → `/reports`, `ADMIN` & `SRE_DEV` → `/observability`).
2. **Dashboard Tổng quan & Pipeline Observability (`/observability` — `WEB-007`, *Chụp Hình 5.1*):**
   - Polling `GET /api/v1/observability/metrics` định kỳ mỗi **5 giây (`<= 10s`)** kèm nút tạm dừng/tiếp tục polling và chấm trạng thái Live.
   - 4 thẻ KPI nổi (`Events/min`, `Queue Backlog / Kafka Consumer Lag`, `Tỷ lệ lỗi Parse & DLQ`, `Dung lượng đĩa ES`) + biểu đồ `Recharts` Streaming Area/Line thời gian thực và thẻ trạng thái các dịch vụ.
3. **Tra cứu Log toàn văn — Log Explorer (`/logs` — `WEB-004`, `WEB-005`, *Chụp Hình 5.2*):**
   - Thanh tìm kiếm `.neu-inset`, bộ lọc `Host`, `Service`, `Severity`, `Trace ID`, `Khung giờ` và biểu đồ cột **Timeline Histogram** (`Recharts`).
   - Bảo đảm luồng điều tra **`<= 3 clicks` (`NFR-09`)**:
     - *Click 1:* Tự động đọc query params trên URL (`?host=...&service=...&severity=...&trace_id=...`) từ **Deep-link Telegram** và truy vấn ngay khi mở trang.
     - *Click 2:* Nhấp dòng log trên bảng bung khung lõm `.neu-inset` hiển thị JSON payload & `Stack Trace` bằng font `JetBrains Mono`.
     - *Click 3:* Nhấp nút nổi **`"Filter by trace_id"`** ngay trong khung chi tiết để truy vết toàn bộ chuỗi gọi dịch vụ liên quan.
4. **Quản lý Sự cố (`/incidents` — `WEB-006`):** Bảng sự cố trong `.neu-card`, nổi bật huy hiệu gom nhóm `incident_count` (vd: `100 sự kiện gom nhóm`), chuyển trạng thái (`OPEN`, `INVESTIGATING`, `RESOLVED`) và nút nhảy thẳng sang `/logs`.
5. **Quản trị Quy tắc Cảnh báo & Chính sách ILM (`/rules` — `WEB-008`, *Chụp Hình 5.4a*):** Chỉ mở cho `ADMIN` / `SRE_DEV`; tạo/sửa/bật tắt quy tắc cập nhật nóng `0s downtime` kèm 4 thẻ trực quan hóa vòng đời Elasticsearch ILM (`Hot`, `Warm`, `Cold`, `Delete`).
6. **Báo cáo Vận hành Ngày (`/reports` — `WEB-009`, *Chụp Hình 5.4b*):** Hiển thị chỉ số **SLA (%)**, tỷ lệ lỗi, biểu đồ Top 10 mã lỗi, nút *"Tổng hợp báo cáo ngay"* và 2 nút nổi **`Tải PDF`** / **`Tải Excel`**.
