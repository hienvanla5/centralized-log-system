---
name: csla-soft-ui
description: >-
  Use this skill whenever designing, scaffolding, implementing, or styling any screen or
  component in apps/web-dashboard (tasks WEB-002 through WEB-009) to apply the CSLA Hybrid
  Neumorphism Soft UI design system (TailwindCSS tokens, dual shadows, WCAG 2.2 AA contrast,
  Recharts observability themes, and screenshot-ready layouts for Report Figures 5.1 to 5.4).
---

# CSLA Hybrid Neumorphism Soft UI Design System Skill

Hệ thống thiết kế chuẩn **Modern Soft UI (Hybrid Neumorphism)** dành riêng cho `apps/web-dashboard` (**React 18 + TypeScript + Vite + TailwindCSS + Recharts**), kết hợp thẩm mỹ bề mặt nổi mềm (extruded/inset dual shadows) với độ tương phản sắc nét chuẩn **WCAG 2.2 AA** để đọc bảng log dày đặc và chụp ảnh báo cáo **Hình 5.1 – 5.4** rõ nét.

> **Tài liệu Token & Mã nguồn Cấu hình Đầy đủ:** Đọc [references/design-tokens.md](./references/design-tokens.md) khi khởi tạo `WEB-002` (`tailwind.config.ts`, `index.css`, lớp `.neu-*` và cấu hình Recharts).

---

## 1. Năm Nguyên tắc Cốt lõi (Hybrid Neumorphism cho Hệ thống Log)

1. **Bề mặt Đồng nhất (Unified Cool-Slate Surface):** Toàn bộ nền canvas (`#EBF0F6`) và bề mặt thẻ (`#EFF4FA`) dùng chung dải màu xanh-xám lạnh dịu; ánh sáng nguồn cố định từ góc trên-trái (`#FFFFFF`), bóng mềm hướng dưới-phải (`#C5D1E0`). Không dùng nền trắng tinh `#FFFFFF` hay đen tuyền `#000000` làm nền chính vì sẽ triệt tiêu hiệu ứng bóng kép.
2. **Phân cấp Chiều sâu Rõ ràng (Extruded vs. Inset):**
   - **Nổi mềm (`shadow-neu-md` / `.neu-card`):** Sidebar, thẻ KPI, khung biểu đồ Recharts, bảng dữ liệu, modal.
   - **Lõm mềm (`shadow-neu-inset` / `.neu-inset`):** Ô tìm kiếm Full-text DSL, bộ lọc dropdown, tab đang chọn, khung bung JSON payload / Stack Trace (`font-mono`).
   - **Phản hồi nhấn (`150ms ease-out`):** Nút bấm chuyển mượt từ `shadow-neu-sm` → `shadow-neu-pressed` khi `:active`.
3. **Chống Mờ & Đạt Tương phản WCAG 2.2 AA (`>= 4.5:1`):**
   - Mọi thẻ nổi bắt buộc có viền bắt sáng mảnh `1px solid rgba(255,255,255,0.78)` để đường biên không bị nhòa trên máy chiếu hoặc ảnh chụp báo cáo.
   - Chữ chính `#0F172A`, chữ phụ `#334155`, chữ mờ tối thiểu `#52627A` (`> 5:1`).
   - Không dựa vào mỗi màu sắc để biểu đạt trạng thái: mọi nhãn mức lỗi (`FATAL`, `CRITICAL`, `ERROR`, `WARN`, `INFO`) phải đi kèm chữ in hoa + biểu tượng/chấm trạng thái riêng biệt.
4. **Typography Chuẩn Tiếng Việt & Dữ liệu Kỹ thuật:**
   - UI & Tiêu đề: **`Be Vietnam Pro`** (hỗ trợ hoàn hảo dấu tiếng Việt, hiện đại, sạch mắt).
   - Chỉ số KPI, Timestamp UTC, `trace_id`, mã lỗi, Stack Trace: **`JetBrains Mono`** kèm class `tabular-nums` (chống giật số khi trang Observability cập nhật mỗi 5–10 giây!).
5. **Thao tác Chuyên nghiệp & Khả năng Truy cập:**
   - Mọi nút/input giữ vòng lấy nét bàn phím rõ ràng (`focus-visible:ring-2 focus-visible:ring-[#1F4E78]`), hỗ trợ `prefers-reduced-motion`, kích thước vùng bấm tối thiểu `36–44px`.

---

## 2. Bản thiết kế Áp dụng Cho 6 Màn hình CSLA (`WEB-002` → `WEB-009`)

| Màn hình & Task | Thành phần Soft UI trọng tâm | Lưu ý phục vụ Kiểm thử & Chụp Hình Chương 5 |
| :--- | :--- | :--- |
| **AppShell (`WEB-002`)** | Sidebar trái nổi mềm (`w-64`, mục đang chọn dùng `.neu-inset` + vạch nhấn `#1F4E78`), Topbar hiển thị vai trò RBAC dạng badge nổi, nút đăng xuất. | Ẩn rõ menu không thuộc quyền (`MANAGER` không thấy menu `Quy tắc & ILM` và `Log Explorer`). |
| **1. Đăng nhập (`WEB-003`)** | Card đăng nhập đặt giữa nền `#EBF0F6` với `shadow-neu-lg` bo `24px`, 2 ô input `.neu-inset`, nút đăng nhập màu `#1F4E78` nổi bóng, hàng 3 nút pill điền nhanh tài khoản mẫu Demo (`Admin`, `SRE/Dev`, `Manager`). | Đăng nhập xong chuyển hướng đúng theo vai trò (`MANAGER` → `/reports`; `ADMIN`/`SRE_DEV` → `/observability`). |
| **2. Tổng quan & Pipeline Observability (`WEB-007`)** | Hàng 4 thẻ KPI nổi (`Events/min`, `Kafka Queue Backlog`, `Tỷ lệ lỗi Parse / DLQ`, `Dung lượng đĩa ES %`) dùng `tabular-nums`; 2 biểu đồ Recharts Streaming Area/Line nằm trong `.neu-card`; nút **Tạm dừng / Tiếp tục polling (5s)** + chấm trạng thái Live. | **Chụp Hình 5.1:** Khi chạy `log-generator --rate=100000`, tốc độ và biểu đồ Queue Backlog phải hiển thị rõ ràng, không tràn chữ ở `1366x768`. |
| **3. Tra cứu Log — Log Explorer (`WEB-004`, `WEB-005`)** | Thanh tìm kiếm toàn văn `.neu-inset` + bộ lọc đa chiều (`Host`, `Service`, `Severity`, `Trace ID`, `Khung giờ`); biểu đồ cột **Timeline Histogram** Recharts; bảng log gọn (`compact density`); nhấp dòng bung hộp `.neu-inset` nền `#E4EBF3` hiện JSON/Stack Trace (`JetBrains Mono`) kèm nút nổi **`Filter by trace_id`**. | **Chụp Hình 5.2 & `NFR-09` (`<= 3 clicks`):** Đọc tự động query URL từ Deep-link Telegram (`?host=...&service=...&trace_id=...`), click dòng → click `Filter by trace_id`. |
| **4. Quản lý Sự cố (`WEB-006`)** | Bảng sự cố nằm trong `.neu-card`, nổi bật huy hiệu gom nhóm khử trùng lặp (vd: `100 sự kiện gom nhóm → 1 cảnh báo`), bộ lọc trạng thái (`OPEN`, `INVESTIGATING`, `RESOLVED`) dạng pill chuyển đổi `.neu-inset`/`.neu-btn`, nút nhảy nhanh sang Log Explorer. | Đối chiếu trực quan cùng **Hình 5.3** chứng minh Redis `SET NX EX 60s` hoạt động chính xác. |
| **5. Quy tắc Cảnh báo & ILM (`WEB-008`)** | Nửa trên: danh sách & form tạo/sửa `AlertRule` (toggle bật/tắt dạng công tắc Soft UI lõm/nổi, huy hiệu *"Áp dụng nóng 0s downtime"*). Nửa dưới: 4 thẻ ngang mô tả vòng đời **Elasticsearch ILM** (`Hot 1–7d` → `Warm 8–30d` → `Cold 31–90d nén >=60%` → `Delete >90d`) + nút mô phỏng nén. | **Chụp Hình 5.4a:** Hiển thị sắc nét quy tắc và trạng thái 4 tầng ILM. |
| **6. Báo cáo Vận hành Ngày (`WEB-009`)** | Thẻ tổng hợp **SLA (%)**, tổng lượng log, tỷ lệ lỗi và biểu đồ cột ngang **Top 10 mã lỗi**; nút chính *"Tổng hợp báo cáo ngay"*; bảng lịch sử báo cáo có 2 nút nổi **`Tải PDF`** (đỏ đậm) và **`Tải Excel`** (xanh lá đậm). | **Chụp Hình 5.4b:** Đảm bảo tải file `.pdf` và `.xlsx` thành công ngay trên trình duyệt. |

---

## 3. Quy trình Thực thi & Kiểm tra Trước Khi Bàn giao (`Pre-Delivery Checklist`)

Khi hoàn thành bất kỳ task UI nào (`WEB-002` → `WEB-009`), Agent bắt buộc kiểm tra 6 mục sau:
- [ ] `tailwind.config.ts` và `index.css` đã khai báo đủ token `neu-*` và font `Be Vietnam Pro` + `JetBrains Mono` từ [references/design-tokens.md](./references/design-tokens.md).
- [ ] Mọi thẻ nổi dùng nền `#EFF4FA` + `shadow-neu-md` + viền mảnh sáng; mọi input/khung code dùng `#E4EBF3` + `shadow-neu-inset`.
- [ ] Toàn bộ nhãn `Severity` và trạng thái đều có độ tương phản `>= 4.5:1` và có văn bản/biểu tượng đi kèm.
- [ ] Các biểu đồ Recharts dùng đúng bảng màu CSLA, có Tooltip Soft UI rõ nét và hỗ trợ responsive (`ResponsiveContainer`).
- [ ] Không có thanh cuộn ngang bất thường ở khung màn hình `1366×768` và `1920×1080`.
- [ ] Chạy `npm run build --workspace=apps/web-dashboard` thành công với 0 lỗi TypeScript/Vite.
