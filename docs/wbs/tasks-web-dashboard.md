# Phân hệ Giao diện Web Dashboard & Trực quan hóa (`WEB-001` → `WEB-009`)

> Nguồn đồng bộ 1:1 từ sheet **`Tasks - Web Dashboard`** trong file `docs/Kế hoạch triển khai demo chương trình - CSLA.xlsx`.
> Tổng khối lượng phân hệ: **9 Tasks** — **27 Story Points**.

## Bảng Tổng hợp Nhanh

| Mã Task | Đợt (Wave) | Sprint | Tên công việc | Phụ trách | Ưu tiên | SP | Phụ thuộc | Trạng thái |
| :---: | :---: | :---: | :--- | :--- | :---: | :-: | :--- | :---: |
| `WEB-001` | Đợt 0 | Sprint 1 | Thiết kế lược đồ CSDL (Bảng 3.9, 3.10), nguyên lý SOLID/GoF Patterns & đặc tả 6 màn hình Web Dashboard (Bảng 3.12) | **Dương Việt Nam** | Bắt buộc | 2 | Không | Hoàn thành |
| `WEB-002` | Đợt 3 | Sprint 2 | Khởi tạo apps/web-dashboard (React 18 + TypeScript + Vite + TailwindCSS + Recharts), Axios Client & Sidebar RBAC | **Dương Việt Nam** | Bắt buộc | 3 | `INF-002`, `WEB-001` | Chưa thực hiện |
| `WEB-003` | Đợt 6 | Sprint 4 | Xây dựng trang Đăng nhập (/login), lưu phiên JWT và điều hướng mặc định theo vai trò (Admin, SRE/Dev, Manager) | **Dương Việt Nam** | Bắt buộc | 3 | `WEB-002`, `API-006` | Chưa thực hiện |
| `WEB-004` | Đợt 6 | Sprint 4 | Xây dựng giao diện Tra cứu Log toàn văn (/logs) với thanh tìm kiếm, bộ lọc đa chiều & biểu đồ Timeline Histogram | **Dương Việt Nam** | Bắt buộc | 4 | `WEB-003`, `API-009` | Chưa thực hiện |
| `WEB-005` | Đợt 6 | Sprint 4 | Hiện thực dòng log mở rộng xem JSON/Stack Trace, đọc URL Deep-link từ Telegram & nút 1-click 'Filter by trace_id' | **Dương Việt Nam** | Bắt buộc | 3 | `WEB-004`, `STR-008` | Chưa thực hiện |
| `WEB-006` | Đợt 6 | Sprint 4 | Xây dựng giao diện Danh sách Sự cố (/incidents) hiển thị số lượng log trùng lặp gom nhóm & đổi trạng thái xử lý | **Dương Việt Nam** | Bắt buộc | 3 | `WEB-003`, `API-010` | Chưa thực hiện |
| `WEB-007` | Đợt 8 | Sprint 5 | Xây dựng trang Dashboard Tổng quan & Pipeline Observability (/observability) tự động cập nhật mỗi <= 10 giây | **Dương Việt Nam** | Bắt buộc | 4 | `WEB-003`, `API-018` | Chưa thực hiện |
| `WEB-008` | Đợt 8 | Sprint 5 | Xây dựng giao diện Tạo/Sửa/Bật tắt quy tắc cảnh báo động (/rules) và bảng trực quan hóa 4 tầng chính sách ILM | **Dương Việt Nam** | Quan trọng | 3 | `WEB-003`, `STR-010`, `API-015` | Chưa thực hiện |
| `WEB-009` | Đợt 8 | Sprint 5 | Xây dựng giao diện Báo cáo Ngày (/reports) hiển thị SLA %, Top dịch vụ/mã lỗi, nút tổng hợp ngay & tải PDF/Excel | **Dương Việt Nam** | Quan trọng | 2 | `WEB-003`, `API-014` | Chưa thực hiện |

---

## Đặc tả Chi tiết Từng Công việc ( Phục vụ Giao việc cho Agent )

### `WEB-001` — Thiết kế lược đồ CSDL (Bảng 3.9, 3.10), nguyên lý SOLID/GoF Patterns & đặc tả 6 màn hình Web Dashboard (Bảng 3.12)
- **User Story:** `CSLA-07-US-002` | **Mô-đun:** Thiết kế CSDL, Mẫu thiết kế & Đặc tả UI | **Loại công việc:** Thiết kế CSDL & UI/UX
- **Người phụ trách:** **Dương Việt Nam** | **Giai đoạn:** `Sprint 1` (`Đợt 0`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `2`
- **Ánh xạ Báo cáo:** Mục 3.5, Mục 3.6, Mục 3.7 (Bảng 3.9–3.14)
- **Task tiên quyết (Depends on):** Không (có thể thực hiện độc lập)
- **Mở khóa cho (Unlocks):** `API-003`, `WEB-002`
- **Tệp mục tiêu dự kiến:** `docs/Báo cáo KTVTKPM.docx`
- **Kết quả kỳ vọng (Definition of Done):** Hoàn thiện mô hình dữ liệu, ma trận nguyên lý/mẫu thiết kế và luồng tương tác điều tra sự cố <= 3 clicks tại Chương 3
- **Cổng kiểm chứng (Verification Gate):** `Đã nghiệm thu trong Báo cáo Chương 3 (Bảng 3.9–3.14)`
- **Ghi chú:** Đã hoàn thành trong Báo cáo KTVTKPM.docx

### `WEB-002` — Khởi tạo apps/web-dashboard (React 18 + TypeScript + Vite + TailwindCSS + Recharts), Axios Client & Sidebar RBAC
- **User Story:** `CSLA-07-US-002` | **Mô-đun:** Khung Giao diện SPA (React + Tailwind) | **Loại công việc:** Phát triển Web Frontend
- **Người phụ trách:** **Dương Việt Nam** | **Giai đoạn:** `Sprint 2` (`Đợt 3`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** Mục 3.2.2, Bảng 3.5, Bảng 3.12
- **Task tiên quyết (Depends on):** `INF-002`, `WEB-001`
- **Mở khóa cho (Unlocks):** `WEB-003`
- **Tệp mục tiêu dự kiến:** `apps/web-dashboard/package.json`, `apps/web-dashboard/vite.config.ts`, `apps/web-dashboard/src/App.tsx`
- **Kết quả kỳ vọng (Definition of Done):** Thiết lập bố cục giao diện giám sát hiện đại, tự động đính kèm JWT token, bắt lỗi 401/403 và ẩn/hiện menu theo 3 vai trò
- **Cổng kiểm chứng (Verification Gate):** `npm run build --workspace=apps/web-dashboard`
- **Ghi chú:** Dùng chung kiểu dữ liệu an toàn với tầng API

### `WEB-003` — Xây dựng trang Đăng nhập (/login), lưu phiên JWT và điều hướng mặc định theo vai trò (Admin, SRE/Dev, Manager)
- **User Story:** `CSLA-06-US-002` | **Mô-đun:** Màn hình 1: Đăng nhập & Phân quyền | **Loại công việc:** Phát triển Web Frontend
- **Người phụ trách:** **Dương Việt Nam** | **Giai đoạn:** `Sprint 4` (`Đợt 6`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** FR-09, NFR-08; Bảng 3.12 (Màn hình 1), TC-F09
- **Task tiên quyết (Depends on):** `WEB-002`, `API-006`
- **Mở khóa cho (Unlocks):** `WEB-004`, `WEB-006`, `WEB-007`, `WEB-008`, `WEB-009`
- **Tệp mục tiêu dự kiến:** `apps/web-dashboard/src/pages/LoginPage.tsx`, `apps/web-dashboard/src/components/ProtectedRoute.tsx`
- **Kết quả kỳ vọng (Definition of Done):** Đăng nhập mượt với 3 tài khoản mẫu; Manager tự động vào trang Báo cáo/Sự cố và bị chặn truy cập trang cấu hình Rules
- **Cổng kiểm chứng (Verification Gate):** `npm run build --workspace=apps/web-dashboard`
- **Ghi chú:** Hỗ trợ hiển thị gợi ý nhanh tài khoản mẫu khi Demo

### `WEB-004` — Xây dựng giao diện Tra cứu Log toàn văn (/logs) với thanh tìm kiếm, bộ lọc đa chiều & biểu đồ Timeline Histogram
- **User Story:** `CSLA-07-US-002` | **Mô-đun:** Màn hình 3: Log Explorer & Histogram | **Loại công việc:** Phát triển Web Frontend
- **Người phụ trách:** **Dương Việt Nam** | **Giai đoạn:** `Sprint 4` (`Đợt 6`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `4`
- **Ánh xạ Báo cáo:** FR-06, NFR-02; Bảng 3.12 (Màn hình 3), TC-F06
- **Task tiên quyết (Depends on):** `WEB-003`, `API-009`
- **Mở khóa cho (Unlocks):** `WEB-005`
- **Tệp mục tiêu dự kiến:** `apps/web-dashboard/src/pages/LogExplorerPage.tsx`
- **Kết quả kỳ vọng (Definition of Done):** Cho phép lọc nhanh theo khoảng thời gian, Host, Service, Severity, từ khóa và vẽ biểu đồ cột mật độ log bằng Recharts
- **Cổng kiểm chứng (Verification Gate):** `npm run build --workspace=apps/web-dashboard`
- **Ghi chú:** Màn hình trọng tâm dùng để chụp Hình 5.2

### `WEB-005` — Hiện thực dòng log mở rộng xem JSON/Stack Trace, đọc URL Deep-link từ Telegram & nút 1-click 'Filter by trace_id'
- **User Story:** `CSLA-07-US-002` | **Mô-đun:** Chi tiết Stack Trace & Luồng <= 3 Clicks | **Loại công việc:** Tối ưu Usability UI
- **Người phụ trách:** **Dương Việt Nam** | **Giai đoạn:** `Sprint 4` (`Đợt 6`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** NFR-09; Mục 3.6.2 (Luồng 1), Hình 5.2, TC-NFR04
- **Task tiên quyết (Depends on):** `WEB-004`, `STR-008`
- **Mở khóa cho (Unlocks):** Điểm cuối nhánh / Nghiệm thu
- **Tệp mục tiêu dự kiến:** `apps/web-dashboard/src/pages/LogExplorerPage.tsx`, `apps/web-dashboard/src/components/LogDetailRow.tsx`
- **Kết quả kỳ vọng (Definition of Done):** Đảm bảo kỹ sư nhấp link từ tin nhắn Telegram -> bung xem Stack Trace -> lọc chuỗi gọi liên service trong đúng <= 3 clicks
- **Cổng kiểm chứng (Verification Gate):** `Mở URL Deep-link -> mở dòng log -> bấm Filter by trace_id (<= 3 clicks)`
- **Ghi chú:** Đáp ứng chính xác kịch bản S11 trong Cây giá trị

### `WEB-006` — Xây dựng giao diện Danh sách Sự cố (/incidents) hiển thị số lượng log trùng lặp gom nhóm & đổi trạng thái xử lý
- **User Story:** `CSLA-07-US-003` | **Mô-đun:** Màn hình 4: Quản lý Sự cố (Incidents) | **Loại công việc:** Phát triển Web Frontend
- **Người phụ trách:** **Dương Việt Nam** | **Giai đoạn:** `Sprint 4` (`Đợt 6`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** FR-03, FR-04; Bảng 3.12 (Màn hình 4), TC-F04
- **Task tiên quyết (Depends on):** `WEB-003`, `API-010`
- **Mở khóa cho (Unlocks):** Điểm cuối nhánh / Nghiệm thu
- **Tệp mục tiêu dự kiến:** `apps/web-dashboard/src/pages/IncidentsPage.tsx`
- **Kết quả kỳ vọng (Definition of Done):** Hiển thị trực quan huy hiệu gom nhóm (ví dụ: 100 log trùng -> 1 cảnh báo), bộ lọc trạng thái Mới/Đang xử lý/Đã đóng & nút xem log
- **Cổng kiểm chứng (Verification Gate):** `npm run build --workspace=apps/web-dashboard`
- **Ghi chú:** Minh họa rõ hiệu quả chống bão cảnh báo trên Web

### `WEB-007` — Xây dựng trang Dashboard Tổng quan & Pipeline Observability (/observability) tự động cập nhật mỗi <= 10 giây
- **User Story:** `CSLA-09-US-002` | **Mô-đun:** Màn hình 2: Pipeline Observability | **Loại công việc:** Phát triển Web Frontend
- **Người phụ trách:** **Dương Việt Nam** | **Giai đoạn:** `Sprint 5` (`Đợt 8`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `4`
- **Ánh xạ Báo cáo:** FR-08, NFR-06; Bảng 3.12 (Màn hình 2), Hình 5.1, TC-F08
- **Task tiên quyết (Depends on):** `WEB-003`, `API-018`
- **Mở khóa cho (Unlocks):** `INF-011`
- **Tệp mục tiêu dự kiến:** `apps/web-dashboard/src/pages/ObservabilityPage.tsx`
- **Kết quả kỳ vọng (Definition of Done):** Vẽ biểu đồ Recharts thời gian thực cho tốc độ Events/min, Kafka Queue Backlog, tỷ lệ lỗi Parse/DLQ, đĩa ES & trạng thái dịch vụ
- **Cổng kiểm chứng (Verification Gate):** `Trang /observability tự động cập nhật biểu đồ Recharts mỗi <= 10s`
- **Ghi chú:** Màn hình trọng tâm dùng để chụp Hình 5.1 khi bắn bão log

### `WEB-008` — Xây dựng giao diện Tạo/Sửa/Bật tắt quy tắc cảnh báo động (/rules) và bảng trực quan hóa 4 tầng chính sách ILM
- **User Story:** `CSLA-04-US-003` | **Mô-đun:** Màn hình 5: Quản trị Quy tắc & ILM | **Loại công việc:** Phát triển Web Frontend
- **Người phụ trách:** **Dương Việt Nam** | **Giai đoạn:** `Sprint 5` (`Đợt 8`) | **Độ ưu tiên:** `Quan trọng` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** FR-05, FR-09, NFR-07; Bảng 3.12 (Màn hình 5), Hình 5.4
- **Task tiên quyết (Depends on):** `WEB-003`, `STR-010`, `API-015`
- **Mở khóa cho (Unlocks):** `INF-011`
- **Tệp mục tiêu dự kiến:** `apps/web-dashboard/src/pages/RulesIlmPage.tsx`
- **Kết quả kỳ vọng (Definition of Done):** Cho phép Admin/SRE cập nhật ngưỡng lỗi, chọn kênh Telegram/Email áp dụng ngay 0s downtime và xem/kích hoạt nén ILM
- **Cổng kiểm chứng (Verification Gate):** `Trang /rules tạo/sửa rule động & hiển thị chính sách 4 tầng ILM`
- **Ghi chú:** Dùng để chụp nửa đầu Hình 5.4 trong Chương 5

### `WEB-009` — Xây dựng giao diện Báo cáo Ngày (/reports) hiển thị SLA %, Top dịch vụ/mã lỗi, nút tổng hợp ngay & tải PDF/Excel
- **User Story:** `CSLA-08-US-002` | **Mô-đun:** Màn hình 6: Báo cáo Vận hành Ngày | **Loại công việc:** Phát triển Web Frontend
- **Người phụ trách:** **Dương Việt Nam** | **Giai đoạn:** `Sprint 5` (`Đợt 8`) | **Độ ưu tiên:** `Quan trọng` | **Story Point:** `2`
- **Ánh xạ Báo cáo:** FR-07; Bảng 3.12 (Màn hình 6), Hình 5.4, TC-F07
- **Task tiên quyết (Depends on):** `WEB-003`, `API-014`
- **Mở khóa cho (Unlocks):** `INF-011`
- **Tệp mục tiêu dự kiến:** `apps/web-dashboard/src/pages/DailyReportsPage.tsx`
- **Kết quả kỳ vọng (Definition of Done):** Trình bày trực quan chất lượng vận hành cho vai trò Manager/Admin và tải tệp báo cáo PDF/Excel bằng 1 cú nhấp chuột
- **Cổng kiểm chứng (Verification Gate):** `Trang /reports kích hoạt báo cáo & tải tệp PDF/Excel`
- **Ghi chú:** Dùng để chụp nửa sau Hình 5.4 trong Chương 5
