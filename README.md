# Hệ thống Phân tích Log Máy chủ Tập trung (CSLA)

> **Học phần:** Kiến trúc và Thiết kế Phần mềm (`KTV332`) — Trường ĐH Công nghệ Thông tin & Truyền thông (ICTU)  
> **Mã số đề tài:** `78219` | **Giảng viên hướng dẫn:** ThS. Nguyễn Thị Dung  
> **Sinh viên thực hiện triển khai Demo:** **La Văn Hiến** (`[Điền Mã SV]` — Lớp Kỹ thuật phần mềm K22B)  
> **Trạng thái lộ trình:** **64 / 64 Tasks (100%)** | **200 / 200 Story Points (100%)** | **15 / 15 Kiểm thử Chương 5 ĐẠT (PASS)**

---

## 1. Giới thiệu Kiến trúc Hệ thống

**CSLA (Centralized Server Log Analytics & Alerting System)** là nền tảng thu thập, chuẩn hóa, cảnh báo sự cố gần thời gian thực và phân tích nhật ký máy chủ tập trung, kết hợp giữa **Event-Driven Architecture (Apache Kafka KRaft)** và **Microservices (NestJS)** với hai luồng xử lý tách biệt hoàn toàn khỏi CSDL nghiệp vụ (`ADR-02`, `BR-01`):

- **Luồng Thu thập Chịu lỗi (`Fluent Bit 3.0`):** Đọc file nhật ký với cơ chế **đệm đĩa cục bộ (`storage.type filesystem`, trần `500 MB`)**, giới hạn tài nguyên cứng `mem_limit: 150m`, `cpus: "0.30"` (`CPU thực tế 0.27%`, `RAM 9.89 MB`), tự động đẩy bù 100% khi mạng Kafka phục hồi.
- **Luồng Cảnh báo Nhanh (`Hot Path` — `apps/alert-service`):** Consumer Group độc lập `alert-hot-path-group` đọc trực tiếp từ Kafka topic `raw-logs` trên bộ nhớ RAM, khử trùng lặp nguyên tử qua **Redis (`SET NX EX 60s`)**, phát thông báo qua **Telegram Bot / Email SMTP** kèm Deep-link điều tra `<= 3 clicks` (`p99 thực tế 7.55s <= 30s`), hỗ trợ **Hot-Reload quy tắc cảnh báo `0s downtime`** qua Redis Pub/Sub `rules:updated` (`3–4 ms`).
- **Luồng Chuẩn hóa, Bảo mật PII & Lưu trữ (`Cold Path` — `apps/log-worker-service`):** Consumer Group stateless `log-worker-cold-path-group` (mở rộng ngang `--scale log-worker-service=2`, Failover thực tế `9.59s <= 15s`, `0%` mất log nhờ idempotent `_id`), bóc tách 4 định dạng (JSON, Nginx, Syslog, Multiline), che giấu `100%` **PII** (`raw_masked: true`), cô lập `100%` log lỗi cú pháp vào **Dead-Letter Queue (`dead-letter-queue`)**, và ghi lô `_bulk` vào **Elasticsearch 8.12** với chính sách vòng đời **4 tầng ILM (`Hot 1–7d → Warm 8–30d → Cold 31–90d best_compression → Delete >90d`)**.
- **Tầng Phục vụ, Báo cáo Lô & Giám sát Nội tại (`apps/api-service` + `apps/web-dashboard` + `Nginx :3000`):** 8 API cốt lõi chuẩn Phụ lục C bảo vệ bằng JWT/RBAC 3 vai trò, bộ đệm tìm kiếm **Redis Cache (`TTL 30s`)**, Cron Job `01:00 AM` tổng hợp báo cáo **PDF / Excel** hoàn toàn từ Elasticsearch (`0%` truy vấn CSDL nghiệp vụ), và giao diện **Hybrid Neumorphism Soft UI** gồm đủ 6 màn hình tại `http://localhost:3000`.

---

## 2. Kết quả Kiểm chứng Tự động Chương 5 & Đối chiếu 5 Kịch bản ATAM

Toàn bộ 15 kịch bản kiểm thử (**Bảng 5.1 `TC-F01..09`** & **Bảng 5.2 `TC-NFR01..06`**) đã được chạy tự động qua `npm run verify:ch5` trực tiếp trên cụm Docker Compose đầy đủ và đạt **15/15 PASS** (chi tiết đầy đủ tại [docs/Ket-qua-kiem-thu-Chuong-5.md](./docs/Ket-qua-kiem-thu-Chuong-5.md)):

| Kịch bản ATAM / Test Case | Chỉ tiêu kiến trúc cam kết | Số đo thực nghiệm trên máy Demo | Kết luận |
| :--- | :--- | :--- | :---: |
| **ATAM 4.2a (`TC-NFR01`, `TC-F04`)** | Cảnh báo `p99 <= 30s`; 100 trùng → 1 tin Telegram | 20/20 tin Telegram thật: **`p50 = 1.38s`**, **`p99 = 7.55s`**; 100 trùng → **1 tin (`347 ms`, `incident_count = 100`)** | **PASS** |
| **ATAM 4.2b (`TC-NFR02`, `TC-F01`)** | Bão `>= 100.000/phút`, Failover `<= 15s`, `0%` mất log | Đỉnh **`100.323 events/phút`**, `docker kill` 1 worker → Failover **`9.59s`**, ES đủ **`30.000/30.000` (`0%` mất)**; Pause Kafka `30.1s` đệm bù **`500/500`** | **PASS** |
| **ATAM 4.2c (`TC-NFR06`, `TC-F02/05`)** | Nén ILM `>= 60%`, Hot-reload `0s`, `100%` PII masked | Cold `best_compression` đạt **`72.03%`** (`readOnly=true`); Hot-reload **`3–4 ms` (`0s downtime`)**; quét **`104.297` docs ES → `100%` PII masked (`0` rò rỉ)** | **PASS** |
| **ATAM 4.2d (`TC-NFR03/04`, `TC-F07`)** | Agent `CPU <= 3%`, `RAM <= 150 MB`, `0%` DB log query, Search `p95 <= 3s` | Fluent Bit **`CPU 0.27%`**, **`RAM 9.89 MB`**; PG đúng **6 bảng quản trị (`0%` query log)**; Báo cáo lô **`0.13s`**; 50 search đồng thời **`p95 = 257 ms`** (`50/50 HTTP 200`); RAM toàn cụm **`1.52 GB <= 5.2 GB`** | **PASS** |
| **ATAM 4.2e (`TC-NFR05`, `TC-F08/09`)** | Observability `<= 10s`, `100%` DLQ, RBAC `403` | Cập nhật metrics **`5.00–6.21s <= 10s`**; DLQ hứng đúng **`1.000/1.000` (`100%`)** log hỏng, ES nhận **`9.000/9.000`** log sạch, `0` crash; `MANAGER` nhận **`HTTP 403`** | **PASS** |

### Bộ ảnh Minh chứng Giao diện Chương 5 (`docs/screenshots/`)
- **Hình 5.1 — Pipeline Observability (`/observability`):** [fig-5-1-observability.png](./docs/screenshots/fig-5-1-observability.png)
- **Hình 5.2 — Log Explorer & Stack Trace (`/logs`):** [fig-5-2-log-explorer.png](./docs/screenshots/fig-5-2-log-explorer.png)
- **Hình 5.3 — Quản lý Sự cố Khử Trùng Lặp (`/incidents`):** [fig-5-3-incidents-dedup.png](./docs/screenshots/fig-5-3-incidents-dedup.png)
- **Hình 5.4a — Quy tắc Động 0s Downtime & ILM 4 tầng (`/rules`):** [fig-5-4a-rules-ilm.png](./docs/screenshots/fig-5-4a-rules-ilm.png)
- **Hình 5.4b — Báo cáo Vận hành Ngày SLA % & PDF/Excel (`/reports`):** [fig-5-4b-daily-reports.png](./docs/screenshots/fig-5-4b-daily-reports.png)

---

## 3. Cấu trúc Kho Mã nguồn (Monorepo)

```text
centralized-log-system/
├── apps/
│   ├── alert-service/         # Hot Path (NestJS): Stream RAM, Redis Dedup 60s, Telegram/SMTP, Hot-Reload
│   ├── log-worker-service/    # Cold Path (NestJS): 4 Parsers, PiiMasker, DLQ, Bulk ES (idempotent _id)
│   ├── api-service/           # Serving & Admin (NestJS + Prisma 6 bảng): JWT/RBAC, Search Cache 30s, Cron PDF/Excel, Observability
│   ├── log-generator/         # CLI giả lập bão tải 100.000 events/phút & kịch bản lỗi Chương 5
│   └── web-dashboard/         # Giao diện SPA 6 màn hình Hybrid Neumorphism Soft UI (React 18 + Tailwind + Recharts)
├── shared/                    # Gói dùng chung @csla/shared (JSON Schema 9 trường Bảng 3.10 & PiiMasker)
├── infra/                     # Cấu hình Fluent Bit, Nginx (:3000), Elasticsearch 4-Tier ILM & Docker Compose
├── scripts/
│   └── verify-ch5.ts          # Bộ kiểm thử tự động 15 kịch bản Chương 5 & xuất báo cáo Markdown
├── docs/
│   ├── Báo cáo KTVTKPM.docx
│   ├── Kế hoạch triển khai demo chương trình - CSLA.xlsx
│   ├── Ket-qua-kiem-thu-Chuong-5.md
│   ├── screenshots/           # Bộ ảnh Hình 5.1 – 5.4 & số liệu đo JSON gốc
│   └── wbs/                   # Thư viện WBS Markdown & Lộ trình DAG 10 Đợt
├── docker-compose.yml         # Khởi chạy trọn bộ 9 dịch vụ (~1.52 GB RAM thực tế / trần 3.90 GB <= 5.2 GB)
└── STATE.md                   # Bảng tiến độ 64/64 Tasks (100%)
```

---

## 4. Hướng dẫn Cài đặt & Khởi chạy Nhanh (Khớp Phụ lục B)

### Yêu cầu môi trường
- **Node.js `>= 20 LTS`** (đã kiểm chứng trên Node v24.19 / npm 10.9)
- **Docker Engine `v24+`** & **Docker Compose `v2+`** (máy cá nhân RAM `>= 8–16 GB`; tổng `mem_limit` cụm container là `3.90 GB <= 5.2 GB`)

### Bước khởi chạy toàn hệ thống

```powershell
# 1. Cài đặt dependencies & cấu hình biến môi trường (điền TELEGRAM_BOT_TOKEN & TELEGRAM_CHAT_ID nếu muốn nhận tin nhắn thật)
npm install
Copy-Item .env.example .env

# 2. Build & khởi chạy trọn bộ 9 containers qua Docker Compose
docker compose up -d --build
docker compose ps

# 3. Truy cập Web Dashboard & API Gateway qua cổng duy nhất:
#    http://localhost:3000

# 4. Chạy bộ kiểm thử tự động toàn trình 15 kịch bản Chương 5 & xuất báo cáo:
npm run verify:ch5
```

### Tài khoản mẫu RBAC (Khớp Mục 5.1.2)
| Vai trò | Tên đăng nhập | Mật khẩu | Phạm vi truy cập |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin` | `Admin@2026!` | Toàn quyền: Observability, Log Explorer, Incidents, CRUD/Xóa Rules, ILM Cold Sim, Báo cáo PDF/Excel |
| **SRE / Developer** | `engineer` | `Eng@2026!` | Observability, Log Explorer, Incidents (cập nhật trạng thái), Thêm/Sửa Rules, ILM Cold Sim, Báo cáo |
| **Manager** | `manager` | `Mgr@2026!` | Xem Báo cáo Ngày (tải PDF/Excel) & Xem Sự cố; bị chặn `HTTP 403` trên `/logs/search`, `/alert-rules`, `/observability` |

---

## 5. Kịch bản Diễn tập Thuyết trình Demo (5 Phút — Bảo vệ Học phần)

1. **Phút 1 — Kiến trúc & Bão tải `100.000 events/phút` (Hình 5.1):**
   - Mở `http://localhost:3000/observability` (đăng nhập `admin / Admin@2026!`).
   - Chạy `npm run log-generator -- --rate=100000 --duration=20 --malformed-rate=0.05` để hội đồng trực tiếp thấy tốc độ vọt lên `>100.000 events/phút`, `Queue Backlog` dâng lên rồi tiêu thụ sạch về `0`, và `100%` log sai định dạng được cô lập vào `dead-letter-queue` mà không sập Worker.
2. **Phút 2 — Khử trùng lặp Redis 60s & Cảnh báo Telegram Bot `<= 30s` (Hình 5.3):**
   - Chạy `npm run log-generator -- --fatal-burst=true --duplicates=100 --error-code=ERR_PAYMENT_GATEWAY_TIMEOUT`.
   - Chiếu điện thoại/ứng dụng Telegram nhận **đúng 1 tin nhắn** sau ~`1 giây` kèm Deep-link; mở `/incidents` xác nhận `100 log → 1 cảnh báo` (`Đã chặn 99 cảnh báo trùng lặp`).
3. **Phút 3 — Điều tra Deep-link `<= 3 clicks` & Bảo mật 100% PII (Hình 5.2):**
   - Bấm nút **Xem log** (hoặc Deep-link trên Telegram) → **Click 1** mở `/logs` đã gắn sẵn bộ lọc → **Click 2** mở bung dòng log xem Stack Trace + huy hiệu `raw_masked: true` (mật khẩu/token/email/SĐT đã thành `***`) → **Click 3** bấm `Filter by trace_id`.
4. **Phút 4 — Hot-Reload `0s Downtime`, ILM Nén Cold `>= 60%` & RBAC `403` (Hình 5.4a):**
   - Mở `/rules`, bật/sửa 1 quy tắc cảnh báo và xem log `docker logs --tail 5 csla-alert-service` chứng minh nạp lại tức thì (`~4 ms`, `0s downtime`).
   - Bấm **Mô phỏng nén Cold (ILM)** chứng minh nén `best_compression` giảm **`>72%`** dung lượng & khóa chỉ đọc (`READ-ONLY`).
   - Đăng nhập `manager / Mgr@2026!` chứng minh chặn quyền truy cập cấu hình (`HTTP 403`).
5. **Phút 5 — Báo cáo Lô Cô lập CSDL & Nghiệm thu Tự động (Hình 5.4b):**
   - Mở `/reports`, bấm **Tổng hợp báo cáo ngay** (chỉ `~35 ms`, `0% truy vấn DB nghiệp vụ`) và tải trực tiếp tệp **PDF** & **Excel (.xlsx)**.
   - Mở [docs/Ket-qua-kiem-thu-Chuong-5.md](./docs/Ket-qua-kiem-thu-Chuong-5.md) trình bày kết quả đo định lượng **15/15 PASS** và `docker stats --no-stream` chứng minh tổng RAM toàn cụm chỉ `~1.52 GB`.
