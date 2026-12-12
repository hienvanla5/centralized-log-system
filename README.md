# Hệ thống Phân tích Log Máy chủ Tập trung (CSLA)

> **Học phần:** Kiến trúc và Thiết kế Phần mềm (`KTV332`) — Trường ĐH Công nghệ Thông tin & Truyền thông (ICTU)  
> **Mã số đề tài:** `78219` | **Giảng viên hướng dẫn:** ThS. Nguyễn Thị Dung  
> **Sinh viên thực hiện triển khai Demo:** **La Văn Hiến** (`[Điền Mã SV]` — Lớp Kỹ thuật phần mềm K22B)

---

## 1. Giới thiệu Kiến trúc Hệ thống

**CSLA (Centralized Server Log Analytics & Alerting System)** là nền tảng thu thập, chuẩn hóa, cảnh báo sự cố gần thời gian thực và phân tích nhật ký máy chủ tập trung, kết hợp giữa **Event-Driven Architecture (Apache Kafka KRaft)** và **Microservices (NestJS)** với hai luồng xử lý tách biệt hoàn toàn khỏi CSDL nghiệp vụ:

- **Luồng Cảnh báo Nhanh (`Hot Path` — `alert-service`):** Tiêu thụ trực tiếp luồng sự kiện từ Kafka trên bộ nhớ RAM, đối khớp quy tắc lỗi nghiêm trọng (`FATAL`, `CRITICAL`), khử trùng lặp nguyên tử qua **Redis (`SET NX EX 60s`)** và phát thông báo khẩn qua **Telegram Bot / Email SMTP** trong **`<= 30 giây`**.
- **Luồng Chuẩn hóa, Lưu trữ & Báo cáo Lô (`Cold Path` — `log-worker-service` & `api-service`):** Bóc tách đa định dạng (JSON, Nginx, Syslog, Multiline Stack-trace), che giấu `100%` thông tin nhạy cảm **PII**, cô lập `100%` log sai cú pháp vào **Dead-Letter Queue (`dead-letter-queue`)**, ghi lô vào **Elasticsearch 8.x** kèm chính sách vòng đời **ILM 4 tầng (30–90 ngày)** và chạy Cron Job `01:00 AM` kết xuất báo cáo **PDF / Excel** trước `07:00 sáng`.
- **Giám sát Nội tại & Tra cứu Tương tác (`web-dashboard` & `Nginx`):** Giao diện SPA (`React 18 + TailwindCSS + Recharts`) tích hợp trang **Pipeline Observability** cập nhật mỗi `<= 10 giây` và màn hình **Log Explorer** hỗ trợ điều tra từ Deep-link Telegram trong **`<= 3 clicks`** với bộ đệm **Redis Cache (`TTL 30s`)**.

---

## 2. Phạm vi Công việc Triển khai Bản Demo (64 Tasks — 200 Story Points)

Toàn bộ lộ trình triển khai mã nguồn và kiểm thử bản Demo do **La Văn Hiến** thực hiện, chia thành 4 phân hệ kỹ thuật qua **6 Sprints (10 Đợt DAG)**:

| STT | Phân hệ kỹ thuật | Nội dung triển khai trọng tâm | Số Task | Story Point |
| :-: | :--- | :--- | :---: | :---: |
| 1 | **Infra & Testing** | Monorepo, `Docker Compose` (~5GB RAM), Kafka KRaft, Fluent Bit Local Buffer, Nginx `:3000`, `log-generator` 100k/phút & Kiểm thử tự động Chương 5 (`TC-F01..09`, `TC-NFR01..06`) | 18 | 49 |
| 2 | **Stream & Worker** | `@csla/shared` (`dtos`, `PiiMasker`), Luồng Hot Path (`alert-service`, Redis Dedup `60s`, Telegram/SMTP) & Cold Path (`log-worker-service`, Đa Parser, DLQ, Bulk ES) | 18 | 59 |
| 3 | **API & Storage** | `api-service`, PostgreSQL 16 (`Prisma` 6 bảng + Seed 3 vai trò RBAC), Auth JWT/RBAC, Search Cache `30s`, Cron Báo cáo PDF/Excel & Observability API | 19 | 65 |
| 4 | **Web Dashboard** | Giao diện `React 18 + TailwindCSS + Recharts` gồm 6 màn hình chuẩn Bảng 3.12 và luồng điều tra sự cố `<= 3 clicks` | 9 | 27 |
| | **TỔNG CỘNG** | **Thực hiện toàn trình End-to-End (La Văn Hiến)** | **64** | **200** |

---

## 3. Cấu trúc Kho Mã nguồn & Tài liệu Lộ trình (AI-Agent Ready)

```text
centralized-log-system/
├── apps/
│   ├── alert-service/         # Dịch vụ cảnh báo thời gian thực Hot Path (NestJS)
│   ├── log-worker-service/    # Dịch vụ chuẩn hóa, che PII, DLQ & Bulk ES Cold Path (NestJS)
│   ├── api-service/           # API Gateway, Auth JWT/RBAC, Search Cache, Báo cáo & Observability
│   ├── log-generator/         # Công cụ giả lập tải 100.000 events/phút & kịch bản lỗi Chương 5
│   └── web-dashboard/         # Giao diện Web SPA 6 màn hình (React 18 + TailwindCSS + Recharts)
├── shared/                    # Gói dùng chung @csla/shared (JSON Schema Bảng 3.10 & PiiMasker)
├── infra/                     # Cấu hình Fluent Bit, Nginx, Elasticsearch ILM & Docker Compose
├── docs/
│   ├── Báo cáo KTVTKPM.docx   # Báo cáo học phần đầy đủ (Chương 1 -> Chương 5 & Phụ lục)
│   ├── Kế hoạch triển khai demo chương trình - CSLA.xlsx
│   └── wbs/                   # Thư viện WBS Markdown & Lộ trình DAG 10 Đợt (ROADMAP.md)
├── .agents/skills/            # Bộ Skills chuyên biệt hỗ trợ phát triển & kiểm thử với Coding Agent
├── AGENTS.md                  # Quy tắc kiến trúc toàn cục cho Coding Agent
└── STATE.md                   # Bảng điều khiển trạng thái tiến độ 64 Tasks (200 Story Points)
```

- Xem lộ trình thực thi 10 Đợt (DAG): [docs/wbs/ROADMAP.md](./docs/wbs/ROADMAP.md)
- Xem tiến độ hiện tại & các task sẵn sàng làm ngay: [STATE.md](./STATE.md)

---

## 4. Hướng dẫn Cài đặt & Lệnh Vận hành Nhanh (Khớp Phụ lục B)

### Yêu cầu môi trường tối thiểu
- **Node.js `>= 20 LTS`** (đã kiểm chứng trên Node v24.19 / npm 10.9)
- **Docker Engine `v24+`** & **Docker Compose `v2+`** (máy cá nhân RAM `>= 8–16 GB`, cụm container giới hạn trần ~`5 GB RAM`)

### Các lệnh cốt lõi tại thư mục gốc

```powershell
# 1. Cài đặt dependencies Monorepo & biên dịch gói dùng chung @csla/shared
npm install
npm run build:shared
npm run test:shared

# 2. Khởi chạy toàn bộ cụm Demo bằng Docker Compose (sau khi hoàn tất Đợt 2 & 8)
Copy-Item .env.example .env
docker compose up -d --build
docker compose ps

# 3. Kích hoạt công cụ giả lập tải bão log 100.000 sự kiện/phút (sau Đợt 4)
npm run log-generator -- --rate=100000 --fatal-burst=true

# 4. Chạy bộ kiểm thử tự động & xuất báo cáo số liệu Chương 5 (sau Đợt 9)
npm run verify:ch5
```

### Tài khoản mẫu RBAC (Khớp Mục 5.1.2)
- **Admin:** `admin` / `Admin@2026!`
- **Kỹ sư SRE/Dev:** `engineer` / `Eng@2026!`
- **Quản lý (Manager):** `manager` / `Mgr@2026!`

