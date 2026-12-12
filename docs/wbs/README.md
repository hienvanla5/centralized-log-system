# Thư viện Phân rã Công việc (WBS) & Lộ trình Thực thi với AI Agent

Thư mục `docs/wbs/` chứa bản tách Markdown chuẩn hóa 100% từ file [Kế hoạch triển khai demo chương trình - CSLA.xlsx](../K%E1%BA%BF%20ho%E1%BA%A1ch%20tri%E1%BB%83n%20khai%20demo%20ch%C6%B0%C6%A1ng%20tr%C3%ACnh%20-%20CSLA.xlsx), được thiết kế để các Coding Agent đọc hiểu ngữ cảnh tức thì mà không cần đọc toàn bộ file nhị phân `.xlsx` hay `.docx`.

## Cấu trúc Tài liệu trong `docs/wbs/`

| File Markdown | Nội dung & Mục đích sử dụng |
| :--- | :--- |
| [ROADMAP.md](./ROADMAP.md) | **Tài liệu quan trọng nhất khi lập trình:** Đồ thị phụ thuộc (DAG) chia 64 tasks thành **10 Đợt thực thi (Wave 0 → Wave 9)** kèm cổng kiểm chứng. |
| [team-assignments.md](./team-assignments.md) | Sổ tay lộ trình cá nhân của từng thành viên trong nhóm 5 người (mỗi người đúng **40 SP = 20.0%**), đặc biệt chi tiết cho phần Chương 5 của **La Văn Hiến**. |
| [tasks-infra-testing.md](./tasks-infra-testing.md) | Đặc tả 18 tasks (`INF-001` → `INF-018`, 49 SP): Monorepo, Docker Compose ~5GB RAM, Kafka KRaft, Fluent Bit, Nginx, `log-generator` & Kiểm thử Chương 5. |
| [tasks-stream-worker.md](./tasks-stream-worker.md) | Đặc tả 18 tasks (`STR-001` → `STR-018`, 59 SP): `@csla/shared`, Hot Path (`alert-service`, Redis Dedup 60s, Telegram/SMTP) & Cold Path (`log-worker-service`, Parser, PII, DLQ, Bulk ES). |
| [tasks-api-storage.md](./tasks-api-storage.md) | Đặc tả 19 tasks (`API-001` → `API-019`, 65 SP): `api-service`, Prisma 6 bảng + Seed, Auth JWT/RBAC, Search Cache 30s, Cron Báo cáo PDF/Excel & Observability API. |
| [tasks-web-dashboard.md](./tasks-web-dashboard.md) | Đặc tả 9 tasks (`WEB-001` → `WEB-009`, 27 SP): 6 màn hình ReactJS + TailwindCSS + Recharts và luồng điều tra sự cố `<= 3 clicks`. |
| [epics-and-backlog.md](./epics-and-backlog.md) | Danh mục 6 Vai trò, 9 Epics (`CSLA-01..09`), 12 Quy tắc kiến trúc (`BR-01..12`) và 22 User Stories. |
| [acceptance-criteria.md](./acceptance-criteria.md) | Ngưỡng đo Given/When/Then cho **Bảng 5.1 (`TC-F01..09`)** và **Bảng 5.2 (`TC-NFR01..06`)**. |

## Cách Giao Việc Cho Agent Đúng Lộ Trình

Bạn chỉ cần gõ ngắn gọn một trong các mẫu lệnh sau, Agent sẽ tự động kích hoạt skill `execute-wbs-task`, kiểm tra [STATE.md](../../STATE.md) và thực thi đúng thứ tự phụ thuộc:

1. **Thực hiện 1 task cụ thể theo mã:**
   > `"Thực hiện task INF-002"` hoặc `"Triển khai task INF-003 theo lộ trình"`
2. **Thực hiện tuần tự phần việc của La Văn Hiến theo đợt:**
   > `"Thực hiện các task của La Văn Hiến ở Đợt 2 (INF-003, INF-004, INF-005, INF-006)"`
3. **Thực hiện trọn vẹn một Đợt (Wave) hoặc Sprint:**
   > `"Hãy hoàn thành toàn bộ Đợt 1 trong STATE.md"`
4. **Đồng bộ trạng thái từ `STATE.md` ngược lại vào file Excel nhóm:**
   > `"Đồng bộ trạng thái STATE.md sang file Excel kế hoạch"`
