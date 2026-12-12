---
name: execute-wbs-task
description: >-
  Use this skill whenever the user asks to execute, continue, check, or update a WBS task
  (even if the user only provides a Task ID like INF-003, STR-006, API-005, WEB-004), run the next
  ready task in the roadmap, implement a Wave/Sprint from docs/wbs/ROADMAP.md, or synchronize task
  progress between STATE.md and the Excel WBS plan.
---

# Execute WBS Task, Auto-Trace Context & Control `STATE.md`

Quy trình chuẩn 6 bước đảm bảo khi người dùng **chỉ gửi mỗi mã Task ID**, Agent vẫn tự động truy ngược đầy đủ **User Story gốc → Epic → Quy tắc nghiệp vụ (`BR-*`) → Tiêu chí chấp nhận (`TC/AC`) → `AGENTS.md` cục bộ & `SKILL.md` liên quan**, thực hiện đúng thứ tự phụ thuộc DAG và đồng bộ tuyệt đối `STATE.md` ↔ Excel.

## Quy trình Thực hiện (6 Bước Bắt buộc)

### Bước 1: Kiểm tra Cổng DAG & Xuất Trọn Bộ Ngữ Cảnh Gốc
Chạy lệnh sau với mã task được yêu cầu (hoặc `--next` nếu người dùng muốn làm task tiếp theo):

```powershell
# Tự động kiểm tra READY/BLOCKED và in trọn bộ 6 phần ngữ cảnh gốc của task:
python .agents/skills/execute-wbs-task/scripts/check_task_ready.py <TASK_ID>

# Hoặc liệt kê các task đã mở khóa sẵn sàng làm ngay:
python .agents/skills/execute-wbs-task/scripts/check_task_ready.py --next
```

- Script tự động tổng hợp và hiển thị đủ 6 mục:
  1. **Trạng thái DAG (`READY` / `BLOCKED` / `ALREADY_DONE`)** và danh sách task bị mở khóa tiếp theo.
  2. **Đặc tả Task** trích từ `docs/wbs/tasks-*.md` (tệp mục tiêu, DoD, Verification Gate).
  3. **User Story gốc & Epic DoD** trích từ [epics-and-backlog.md](../../../docs/wbs/epics-and-backlog.md).
  4. **Quy tắc nghiệp vụ & kiến trúc liên quan (`BR-*`)** gắn với Story đó (kèm `Then` và `Guard`).
  5. **Tiêu chí chấp nhận & Test Cases (`TC-F` / `TC-NFR` / `AC`)** trích từ [acceptance-criteria.md](../../../docs/wbs/acceptance-criteria.md).
  6. **Danh sách `AGENTS.md` cục bộ & `SKILL.md`** cần đọc thêm trước khi code.
- Nếu kết quả báo **`BLOCKED`** (exit code `2`): Dừng lại, thông báo rõ các mã task tiên quyết còn thiếu và đề xuất thực hiện task tiên quyết trước.

### Bước 2: Nạp Quy tắc Cục bộ & Skill Chuyên biệt
Đọc đầy đủ các file `AGENTS.md` cục bộ và `SKILL.md` mà mục `[6]` của `check_task_ready.py` chỉ định (ví dụ: đọc `csla-soft-ui/SKILL.md` + `references/design-tokens.md` khi làm `WEB-002`..`WEB-009`; đọc `nestjs-service-scaffold/SKILL.md` khi làm dịch vụ NestJS; đọc `docker-infra-ops/SKILL.md` khi làm `infra/`).

### Bước 3: Đánh dấu Bắt đầu (`Đang thực hiện`)
Trước khi tạo/sửa mã nguồn, khóa trạng thái task sang `in_progress` (`[-]`):

```powershell
python .agents/skills/execute-wbs-task/scripts/sync_state_to_xlsx.py --set <TASK_ID>=in_progress
```

### Bước 4: Triển khai Mã nguồn Bám Sát Ngữ Cảnh Gốc
Thực thi đúng danh sách `Tệp mục tiêu dự kiến`, thỏa mãn 100% **Business Rules (`BR-*`)**, **Precondition/Postcondition của User Story gốc** và **Tiêu chí chấp nhận (`Given / When / Then`)** đã truy ngược ở Bước 1.

### Bước 5: Chạy Cổng Kiểm chứng (`Verification Gate`)
Thực thi lệnh kiểm chứng được ghi trong đặc tả của task (ví dụ: `npm run build --workspace=...`, `docker compose config --quiet`, hoặc kiểm tra các kịch bản `TC-F` / `TC-NFR` liên quan).
- Nếu lỗi hoặc chưa đạt bất kỳ tiêu chí chấp nhận nào: Sửa triệt để cho tới khi PASS.

### Bước 6: Chốt Hoàn thành & Đồng bộ Sang File Excel Kế hoạch
Ngay sau khi kiểm chứng thành công, cập nhật `STATE.md` (tự động tính lại % tiến độ 4 phân hệ, hàng đợi *Next Unblocked Tasks*, ghi nhật ký kiểm toán) và đồng bộ sang file Excel bằng 1 lệnh:

```powershell
python .agents/skills/execute-wbs-task/scripts/sync_state_to_xlsx.py --set <TASK_ID>=done --note "Mô tả ngắn kết quả & lệnh đã kiểm chứng"
```
