---
description: Quy tắc kiến trúc toàn cục, quy trình kiểm soát lộ trình STATE.md và ràng buộc kỹ thuật bắt buộc cho dự án Hệ thống phân tích log máy chủ tập trung (CSLA - Đề tài 78219).
---

# AGENTS.md — Quy Tắc Toàn Cục Dự Án CSLA (Mã đề tài: 78219)

Tài liệu này áp dụng cho toàn bộ kho mã nguồn Monorepo **Hệ thống phân tích log máy chủ tập trung (Centralized Server Log Analytics & Alerting System — CSLA)**. Mọi Coding Agent hoạt động trong dự án phải tuân thủ nghiêm ngặt các quy định dưới đây.

## 1. Quy trình Thực thi Công việc Theo Lộ trình (`STATE.md` & `docs/wbs/`)

Dự án được chia thành **64 Tasks (200 Story Points)** qua **10 Đợt thực thi (Wave 0 → Wave 9)** có phụ thuộc chặt chẽ (DAG), do sinh viên **La Văn Hiến** trực tiếp thực hiện.

Khi người dùng yêu cầu thực hiện một công việc (theo mã như `INF-003`, task tiếp theo trong lộ trình, hoặc theo đợt/sprint):
1. **Đọc trạng thái trước tiên:** Mở [STATE.md](./STATE.md) và [docs/wbs/ROADMAP.md](./docs/wbs/ROADMAP.md) (kích hoạt skill `execute-wbs-task` nếu có).
2. **Kiểm tra điều kiện tiên quyết (`Deps`):**
   - Chỉ thực hiện ngay khi toàn bộ task trong danh sách `Deps` đã ở trạng thái `[x]`.
   - Nếu có task tiên quyết chưa hoàn thành (`[ ]`), **phải cảnh báo rõ cho người dùng** và đề xuất thực hiện task tiên quyết trước (trừ khi người dùng chỉ định tạo mock/interface tạm thời).
3. **Tra cứu đặc tả chi tiết:** Đọc mục tương ứng của task trong `docs/wbs/tasks-*.md` và tiêu chí nghiệm thu trong [docs/wbs/acceptance-criteria.md](./docs/wbs/acceptance-criteria.md).
4. **Khóa trạng thái khi bắt đầu:** Chuyển dòng task trong `STATE.md` sang `[-]` (*Đang thực hiện*).
5. **Kiểm chứng bắt buộc:** Chạy lệnh tại mục **Cổng kiểm chứng (`Verification Gate`)** của task. Không đánh dấu hoàn thành nếu code chưa biên dịch sạch hoặc container lỗi.
6. **Cập nhật & Đồng bộ kép:** Sau khi PASS kiểm chứng:
   - Đánh dấu `[x]` trong `STATE.md`, cập nhật số đếm tiến độ, danh sách *Next Unblocked Tasks* và ghi 1 dòng vào *Nhật ký Thực thi*.
   - Chạy `python .agents/skills/execute-wbs-task/scripts/sync_state_to_xlsx.py` để đồng bộ trạng thái sang file Excel `docs/Kế hoạch triển khai demo chương trình - CSLA.xlsx`.

## 2. Cấu trúc Monorepo Chuẩn (Khớp Mục 3.4.3a Báo cáo)

```text
centralized-log-system/
├── apps/
│   ├── alert-service/         # Hot Path (NestJS): Stream Kafka trên RAM, Redis Dedup 60s, Telegram/SMTP (<= 30s)
│   ├── log-worker-service/    # Cold Path (NestJS): Đa Parser, Mask PII, đẩy lỗi vào DLQ, Bulk Index ES
│   ├── api-service/           # Serving & Admin (NestJS + Prisma): JWT/RBAC, Search Cache 30s, Cron PDF/Excel, Observability
│   ├── log-generator/         # Công cụ giả lập tải 100.000 events/phút & kịch bản lỗi Chương 5 (CLI TypeScript)
│   └── web-dashboard/         # Giao diện SPA 6 màn hình (React 18 + Vite + TailwindCSS + Recharts)
├── shared/                    # Gói @csla/shared: JSON Log Schema 9 trường (dtos/) & PiiMasker (masking/)
├── infra/                     # Cấu hình Fluent Bit, Nginx, Elasticsearch ILM & bản sao docker-compose.yml
├── scripts/                   # Bộ script tự động kiểm thử & xuất số liệu Chương 5 (verify-ch5.ts)
├── docs/                      # Báo cáo KTVTKPM.docx, File Excel kế hoạch Demo & thư viện docs/wbs/
├── docker-compose.yml         # File khởi chạy trọn bộ hệ thống từ thư mục gốc (khớp Phụ lục B)
└── STATE.md                   # Bảng điều khiển trạng thái tiến độ 64 tasks
```

> Mỗi thư mục con trong `infra/`, `shared/`, và `apps/*` đều có file `AGENTS.md` cục bộ riêng. Khi sửa file ở phân hệ nào, phải tuân thủ thêm `AGENTS.md` của phân hệ đó.

## 3. Các Bất biến Kiến trúc Không Được Vi Phạm (`ADR-01..04` & `BR-01..12`)

1. **Cô lập tuyệt đối CSDL nghiệp vụ (`BR-01`):** `0%` truy vấn tìm kiếm hay báo cáo log chạy trên PostgreSQL hoặc DB nghiệp vụ. PostgreSQL 16 **chỉ** chứa đúng 6 bảng quản trị (`roles`, `users`, `alert_rules`, `incidents`, `daily_reports`, `audit_logs`). Toàn bộ dữ liệu log lưu trên Elasticsearch 8.x.
2. **Tách rời hoàn toàn Hot Path và Cold Path (`ADR-02`, `BR-02`):** `alert-service` và `log-worker-service` tiêu thụ topic `raw-logs` bằng 2 Kafka Consumer Group độc lập (`alert-hot-path-group` và `log-worker-cold-path-group`). Luồng cảnh báo không bao giờ được chờ bước ghi đĩa Elasticsearch.
3. **Ngân sách bộ nhớ máy Demo ~14 GB RAM (`CSLA-01-AC-01`):** Tổng `mem_limit` của toàn bộ cụm Docker Compose phải giữ ở mức **~4.5 – 5.2 GB RAM** (Elasticsearch Heap `1g` / limit `2g`; Kafka Heap `512m` / limit `1g`; Fluent Bit limit cứng `150m` và `cpus: "0.30"`).
4. **Bảo mật PII & Chịu lỗi DLQ (`BR-04`, `BR-05`):** `100%` mật khẩu, token/JWT, email, SĐT phải được che thành `***` (`raw_masked: true`) trước khi ghi xuống Elasticsearch. `100%` dòng log lỗi phân tích cú pháp phải đẩy vào Kafka topic `dead-letter-queue` (không làm crash worker, không vứt bỏ âm thầm).
5. **Thống nhất Ngôn ngữ & Kiểu tĩnh:** Sử dụng **TypeScript (Node.js 20+)** xuyên suốt toàn hệ thống; dùng chung DTO/Constants/Masking từ gói `@csla/shared` thay vì copy-paste giữa các services.
6. **Tài khoản RBAC & Hợp đồng API Chuẩn:** Giữ đúng 3 tài khoản mẫu tại Mục 5.1.2 (`admin / Admin@2026!`, `engineer / Eng@2026!`, `manager / Mgr@2026!`) và đúng đường dẫn 8 API cốt lõi tại Phụ lục C (`/api/v1/...`), cổng truy cập Web qua Nginx tại `http://localhost:3000`.

## 4. Bản đồ Tài liệu & Skills Hỗ trợ Agent

- **Lộ trình & Đặc tả Task:** [docs/wbs/README.md](./docs/wbs/README.md), [docs/wbs/ROADMAP.md](./docs/wbs/ROADMAP.md), [docs/wbs/acceptance-criteria.md](./docs/wbs/acceptance-criteria.md)
- **Skills chuyên dụng trong `.agents/skills/`:**
  - `execute-wbs-task`: Quy trình thực thi task theo DAG, kiểm soát `STATE.md` và đồng bộ file Excel.
  - `docker-infra-ops`: Vận hành, kiểm tra RAM, Kafka KRaft, Fluent Bit buffer và Elasticsearch ILM.
  - `nestjs-service-scaffold`: Khung chuẩn Modular 3 lớp và các mẫu thiết kế GoF cho 3 dịch vụ Backend.
  - `csla-soft-ui`: Hệ thống thiết kế Hybrid Neumorphism Soft UI + TailwindCSS & Recharts tokens cho 6 màn hình `apps/web-dashboard` (`WEB-002` → `WEB-009`).
  - `ch5-benchmark-verify`: Quy trình bắn tải `log-generator` và chạy đo kiểm tự động Bảng 5.1 & Bảng 5.2 Chương 5.
