# Hệ thống Phân tích Log Máy chủ Tập trung (CSLA)

> **Học phần:** Kiến trúc và Thiết kế Phần mềm (`KTV332`) — Trường ĐH Công nghệ Thông tin & Truyền thông (ICTU)  
> **Mã số đề tài:** `78219` | **Giảng viên hướng dẫn:** ThS. Nguyễn Thị Dung  
> **Lớp:** Kỹ thuật phần mềm K22B

---

## 1. Giới thiệu Kiến trúc Hệ thống

**CSLA (Centralized Server Log Analytics & Alerting System)** là nền tảng thu thập, chuẩn hóa, cảnh báo sự cố gần thời gian thực và phân tích nhật ký máy chủ tập trung, kết hợp giữa **Event-Driven Architecture (Apache Kafka KRaft)** và **Microservices (NestJS)** với hai luồng xử lý tách biệt hoàn toàn khỏi CSDL nghiệp vụ:

- **Luồng Cảnh báo Nhanh (`Hot Path` — `alert-service`):** Tiêu thụ trực tiếp luồng sự kiện từ Kafka trên bộ nhớ RAM, đối khớp quy tắc lỗi nghiêm trọng (`FATAL`, `CRITICAL`), khử trùng lặp nguyên tử qua **Redis (`SET NX EX 60s`)** và phát thông báo khẩn qua **Telegram Bot / Email SMTP** trong **`<= 30 giây`**.
- **Luồng Chuẩn hóa, Lưu trữ & Báo cáo Lô (`Cold Path` — `log-worker-service` & `api-service`):** Bóc tách đa định dạng (JSON, Nginx, Syslog, Multiline Stack-trace), che giấu `100%` thông tin nhạy cảm **PII**, cô lập `100%` log sai cú pháp vào **Dead-Letter Queue (`dead-letter-queue`)**, ghi lô vào **Elasticsearch 8.x** kèm chính sách vòng đời **ILM 4 tầng (30–90 ngày)** và chạy Cron Job `01:00 AM` kết xuất báo cáo **PDF / Excel** trước `07:00 sáng`.
- **Giám sát Nội tại & Tra cứu Tương tác (`web-dashboard` & `Nginx`):** Giao diện SPA (`React 18 + TailwindCSS + Recharts`) tích hợp trang **Pipeline Observability** cập nhật mỗi `<= 10 giây` và màn hình **Log Explorer** hỗ trợ điều tra từ Deep-link Telegram trong **`<= 3 clicks`** với bộ đệm **Redis Cache (`TTL 30s`)**.

---

## 2. Thành viên Nhóm & Phân công Trách nhiệm

| STT | Họ và tên | Vai trò & Phân hệ phụ trách chính | Tỷ trọng |
| :-: | :--- | :--- | :---: |
| 1 | **Vũ Anh Minh** | Trưởng nhóm — Kiến trúc Monorepo, `@csla/shared` DTOs, `api-service` Core, Auth JWT/RBAC, Observability API & Điều phối E2E | 20% |
| 2 | **Nguyễn Trung Hiếu** | Luồng Hot Path (`alert-service`), Rule Engine trên RAM, Khử trùng lặp Redis `60s`, Telegram Bot / SMTP & API Sự cố/Quy tắc | 20% |
| 3 | **Nguyễn Văn Nghiệp** | Luồng Cold Path (`log-worker-service`), Đa Parser, PII Masking, DLQ, Bulk Index ES, Chính sách ILM 4 tầng & Cron Báo cáo PDF/Excel | 20% |
| 4 | **Dương Việt Nam** | CSDL PostgreSQL 16 (`Prisma` 6 bảng + Seed), API Tìm kiếm Log + Redis Cache `30s` & Giao diện `web-dashboard` 6 màn hình | 20% |
| 5 | **La Văn Hiến** | Hạ tầng `Docker Compose` (~5GB RAM), Kafka KRaft, Fluent Bit Local Buffer, Nginx `:3000`, `log-generator` 100k/phút & Kiểm thử Chương 5 | 20% |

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
