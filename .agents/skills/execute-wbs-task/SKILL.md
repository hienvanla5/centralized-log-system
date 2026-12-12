---
name: execute-wbs-task
description: >-
  Use this skill whenever the user asks to execute, continue, check, or update a WBS task
  (e.g., INF-003, STR-006, API-005, WEB-004), run the next task for a team member (such as La Văn Hiến),
  implement a Wave/Sprint from docs/wbs/ROADMAP.md, or synchronize task progress between STATE.md
  and the team's Excel plan.
---

# Execute WBS Task & Control `STATE.md`

Quy trình chuẩn 6 bước đảm bảo Agent thực hiện mọi công việc đúng thứ tự đồ thị phụ thuộc (DAG) và giữ đồng bộ tuyệt đối giữa `STATE.md` và `docs/Kế hoạch triển khai demo chương trình - CSLA.xlsx`.

## Quy trình Thực hiện (6 Bước Bắt buộc)

### Bước 1: Kiểm tra Điều kiện Tiên quyết (DAG Gate)
Chạy script kiểm tra trạng thái sẵn sàng của task (hoặc tìm task tiếp theo đã mở khóa):

```powershell
# Kiểm tra một task cụ thể:
python .agents/skills/execute-wbs-task/scripts/check_task_ready.py INF-003

# Hoặc xem toàn bộ task đã mở khóa sẵn sàng làm ngay (có thể lọc theo thành viên):
python .agents/skills/execute-wbs-task/scripts/check_task_ready.py --next
python .agents/skills/execute-wbs-task/scripts/check_task_ready.py --owner "La Văn Hiến"
```

- Nếu kết quả báo **`BLOCKED`**: Dừng lại, thông báo rõ các mã task tiên quyết còn thiếu cho người dùng và đề xuất thực hiện task tiên quyết đó trước.
- Nếu kết quả báo **`READY`**: Chuyển sang Bước 2.

### Bước 2: Đọc Đặc tả Chi tiết & Quy tắc Phân hệ
1. Mở file đặc tả tương ứng trong `docs/wbs/` theo tiền tố mã task:
   - `INF-*` → [tasks-infra-testing.md](../../../docs/wbs/tasks-infra-testing.md)
   - `STR-*` → [tasks-stream-worker.md](../../../docs/wbs/tasks-stream-worker.md)
   - `API-*` → [tasks-api-storage.md](../../../docs/wbs/tasks-api-storage.md)
   - `WEB-*` → [tasks-web-dashboard.md](../../../docs/wbs/tasks-web-dashboard.md)
2. Đối chiếu tiêu chí nghiệm thu liên quan tại [acceptance-criteria.md](../../../docs/wbs/acceptance-criteria.md) và đọc `AGENTS.md` cục bộ của thư mục mục tiêu.

### Bước 3: Đánh dấu Bắt đầu (`Đang thực hiện`)
Trước khi tạo/sửa mã nguồn, khóa trạng thái task sang `in_progress` (`[-]`):

```powershell
python .agents/skills/execute-wbs-task/scripts/sync_state_to_xlsx.py --set <TASK_ID>=in_progress
```

### Bước 4: Triển khai Mã nguồn
Thực thi đúng danh sách `Tệp mục tiêu dự kiến` và `Kết quả kỳ vọng (Definition of Done)` của task. Tuân thủ nghiêm ngặt ngân sách RAM, kiểu dữ liệu `@csla/shared` và mẫu thiết kế GoF của phân hệ.

### Bước 5: Chạy Cổng Kiểm chứng (`Verification Gate`)
Thực thi lệnh kiểm chứng được ghi trong đặc tả của task (ví dụ: `npm run build --workspace=...`, `docker compose config --quiet`, hoặc gọi thử endpoint REST/healthcheck).
- Nếu lỗi: Sửa triệt để cho tới khi PASS, tuyệt đối không chuyển trạng thái `done` khi còn lỗi biên dịch/runtime.

### Bước 6: Chốt Hoàn thành & Đồng bộ Sang File Excel Nhóm
Ngay sau khi kiểm chứng thành công, cập nhật `STATE.md` (tự động tính lại % tiến độ, bảng hàng đợi *Next Unblocked Tasks*, ghi nhật ký kiểm toán) và đồng bộ sang file Excel bằng 1 lệnh:

```powershell
python .agents/skills/execute-wbs-task/scripts/sync_state_to_xlsx.py --set <TASK_ID>=done --note "Mô tả ngắn kết quả & lệnh đã kiểm chứng"
```
