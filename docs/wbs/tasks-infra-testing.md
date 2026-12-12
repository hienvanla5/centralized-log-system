# Phân hệ Hạ tầng, Log Generator & Kiểm thử Chương 5 (`INF-001` → `INF-018`)

> Nguồn đồng bộ 1:1 từ sheet **`Tasks - Infra & Testing`** trong file `docs/Kế hoạch triển khai demo chương trình - CSLA.xlsx`.
> Tổng khối lượng phân hệ: **18 Tasks** — **49 Story Points**.

## Bảng Tổng hợp Nhanh

| Mã Task | Đợt (Wave) | Sprint | Tên công việc | Phụ trách | Ưu tiên | SP | Phụ thuộc | Trạng thái |
| :---: | :---: | :---: | :--- | :--- | :---: | :-: | :--- | :---: |
| `INF-001` | Đợt 0 | Sprint 1 | Chuẩn hóa cấu hình hạ tầng Demo Docker Compose (Bảng 3.8) & thiết kế ma trận 15 kịch bản kiểm thử Chương 5 | **La Văn Hiến** | Bắt buộc | 2 | Không | Hoàn thành |
| `INF-002` | Đợt 1 | Sprint 2 | Khởi tạo cấu trúc Monorepo TypeScript (package.json workspaces, tsconfig.base.json, .gitignore, README.md) | **Vũ Anh Minh** | Bắt buộc | 3 | `API-001`, `INF-001` | Chưa thực hiện |
| `INF-003` | Đợt 2 | Sprint 2 | Thiết kế docker-compose.yml tổng thể kèm healthcheck, mạng nội bộ csla-net & giới hạn cứng RAM (~5 GB) | **La Văn Hiến** | Bắt buộc | 3 | `INF-001`, `INF-002` | Chưa thực hiện |
| `INF-004` | Đợt 2 | Sprint 2 | Cấu hình Apache Kafka 3.7 chế độ KRaft (không ZooKeeper), dual-listener (9092/29092) & khởi tạo topics | **La Văn Hiến** | Bắt buộc | 3 | `INF-003` | Chưa thực hiện |
| `INF-005` | Đợt 2 | Sprint 2 | Cấu hình containers Elasticsearch 8.x (Heap 1GB), PostgreSQL 16, Redis 7 kèm volumes & tệp .env.example | **La Văn Hiến** | Bắt buộc | 3 | `INF-003` | Chưa thực hiện |
| `INF-006` | Đợt 2 | Sprint 2 | Cấu hình Fluent Bit (fluent-bit.conf, parsers.conf) bật đệm đĩa cục bộ <= 500 MB & giới hạn RAM <= 150 MB | **La Văn Hiến** | Bắt buộc | 3 | `INF-004` | Chưa thực hiện |
| `INF-007` | Đợt 2 | Sprint 2 | Viết script init-es-ilm.sh tự động nạp chính sách Elasticsearch ILM 4 tầng & Index Template logs-* | **Nguyễn Văn Nghiệp** | Bắt buộc | 3 | `INF-005`, `STR-012` | Chưa thực hiện |
| `INF-008` | Đợt 4 | Sprint 3 | Xây dựng khung CLI apps/log-generator (TypeScript) sinh mẫu log đa định dạng cho 100–500 máy chủ giả lập | **La Văn Hiến** | Bắt buộc | 3 | `STR-001`, `INF-004` | Chưa thực hiện |
| `INF-009` | Đợt 4 | Sprint 3 | Hiện thực chế độ bắn bão log tốc độ cao (--rate=100000) dùng Kafka batching & khóa phân vùng service:host | **La Văn Hiến** | Bắt buộc | 3 | `INF-008` | Chưa thực hiện |
| `INF-010` | Đợt 4 | Sprint 3 | Bổ sung các cờ kịch bản kiểm thử chuyên biệt: --fatal-burst, --pii-sample, --malformed-rate & --mode=file | **La Văn Hiến** | Bắt buộc | 2 | `INF-006`, `INF-009` | Chưa thực hiện |
| `INF-011` | Đợt 8 | Sprint 5 | Cấu hình Nginx Reverse Proxy (infra/nginx/nginx.conf) mở cổng :3000 & thiết lập Rate Limiting | **La Văn Hiến** | Bắt buộc | 3 | `API-018`, `WEB-007`, `WEB-008`, `WEB-009` | Chưa thực hiện |
| `INF-012` | Đợt 8 | Sprint 5 | Viết Dockerfiles multi-stage (Node 20 Alpine) tối ưu kích thước image cho 3 dịch vụ NestJS, Web & Generator | **La Văn Hiến** | Bắt buộc | 2 | `INF-011`, `INF-010` | Chưa thực hiện |
| `INF-013` | Đợt 9 | Sprint 6 | Viết script kiểm thử tự động 9 kịch bản chức năng Bảng 5.1 (TC-F01 đến TC-F09) | **La Văn Hiến** | Bắt buộc | 3 | `STR-011`, `STR-018`, `API-019` | Chưa thực hiện |
| `INF-014` | Đợt 9 | Sprint 6 | Thực thi đo đạc hiệu năng độ trễ cảnh báo <= 30s (TC-NFR01) & chịu tải 100k/phút + Failover <= 15s (TC-NFR02) | **La Văn Hiến** | Bắt buộc | 3 | `INF-013` | Chưa thực hiện |
| `INF-015` | Đợt 9 | Sprint 6 | Đo cô lập tài nguyên Agent/DB (TC-NFR03), tải 50 tìm kiếm đồng thời p95 <= 3s (TC-NFR04) & 100% DLQ (TC-NFR05) | **La Văn Hiến** | Bắt buộc | 3 | `INF-013` | Chưa thực hiện |
| `INF-016` | Đợt 9 | Sprint 6 | Kiểm chứng tỷ lệ nén ILM >= 60%, Hot-reload 0s downtime, 100% PII masked (TC-NFR06) & xuất báo cáo số liệu | **La Văn Hiến** | Bắt buộc | 2 | `INF-014`, `INF-015` | Chưa thực hiện |
| `INF-017` | Đợt 9 | Sprint 6 | Chụp bộ ảnh minh chứng Hình 5.1 – 5.4 và điền toàn bộ số đo thực tế vào Bảng 5.1, Bảng 5.2 & Phụ lục D | **La Văn Hiến** | Bắt buộc | 2 | `INF-016` | Chưa thực hiện |
| `INF-018` | Đợt 9 | Sprint 6 | Điều phối chạy tích hợp End-to-End toàn nhóm, đối chiếu 5 kịch bản ATAM & diễn tập kịch bản thuyết trình Demo | **Vũ Anh Minh** | Bắt buộc | 3 | `INF-017` | Chưa thực hiện |

---

## Đặc tả Chi tiết Từng Công việc ( Phục vụ Giao việc cho Agent )

### `INF-001` — Chuẩn hóa cấu hình hạ tầng Demo Docker Compose (Bảng 3.8) & thiết kế ma trận 15 kịch bản kiểm thử Chương 5
- **User Story:** `CSLA-09-US-003` | **Mô-đun:** Đặc tả Hạ tầng & Kiểm thử | **Loại công việc:** Thiết kế & Kiểm thử
- **Người phụ trách:** **La Văn Hiến** | **Giai đoạn:** `Sprint 1` (`Đợt 0`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `2`
- **Ánh xạ Báo cáo:** Mục 3.4.5, Chương 5 (Bảng 5.1, 5.2)
- **Task tiên quyết (Depends on):** Không (có thể thực hiện độc lập)
- **Mở khóa cho (Unlocks):** `INF-002`, `INF-003`
- **Tệp mục tiêu dự kiến:** `docs/Báo cáo KTVTKPM.docx`
- **Kết quả kỳ vọng (Definition of Done):** Hoàn thiện bảng thông số container tinh gọn và đặc tả chi tiết Bảng 5.1 (TC-F01..09), Bảng 5.2 (TC-NFR01..06) trong Báo cáo
- **Cổng kiểm chứng (Verification Gate):** `Đã nghiệm thu trong Báo cáo Bảng 3.8 & Chương 5`
- **Ghi chú:** Đã hoàn thành trong Báo cáo KTVTKPM.docx

### `INF-002` — Khởi tạo cấu trúc Monorepo TypeScript (package.json workspaces, tsconfig.base.json, .gitignore, README.md)
- **User Story:** `CSLA-01-US-001` | **Mô-đun:** Khung Monorepo Gốc | **Loại công việc:** Kiến trúc & Khung dự án
- **Người phụ trách:** **Vũ Anh Minh** | **Giai đoạn:** `Sprint 2` (`Đợt 1`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** Mục 3.2.1, Mục 3.4.3a, Phụ lục B
- **Task tiên quyết (Depends on):** `API-001`, `INF-001`
- **Mở khóa cho (Unlocks):** `INF-003`, `STR-001`, `WEB-002`
- **Tệp mục tiêu dự kiến:** `package.json`, `tsconfig.base.json`, `.gitignore`, `README.md`
- **Kết quả kỳ vọng (Definition of Done):** Thiết lập workspaces kết nối shared/ và 5 ứng dụng trong apps/, cấu hình script chạy nhanh khớp Phụ lục B
- **Cổng kiểm chứng (Verification Gate):** `npm install && npx tsc --version`
- **Ghi chú:** Nền tảng chung để cả nhóm phát triển song song

### `INF-003` — Thiết kế docker-compose.yml tổng thể kèm healthcheck, mạng nội bộ csla-net & giới hạn cứng RAM (~5 GB)
- **User Story:** `CSLA-01-US-002` | **Mô-đun:** Hạ tầng Docker Compose | **Loại công việc:** Triển khai & Đóng gói
- **Người phụ trách:** **La Văn Hiến** | **Giai đoạn:** `Sprint 2` (`Đợt 2`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** NFR-05; Bảng 3.8, Mục 5.1.1
- **Task tiên quyết (Depends on):** `INF-001`, `INF-002`
- **Mở khóa cho (Unlocks):** `INF-004`, `INF-005`
- **Tệp mục tiêu dự kiến:** `docker-compose.yml`, `infra/docker-compose.yml`
- **Kết quả kỳ vọng (Definition of Done):** Định nghĩa trọn bộ dịch vụ với thứ tự khởi chạy depends_on an toàn, tổng RAM container ~4.5–5.2 GB phù hợp máy 14 GB RAM
- **Cổng kiểm chứng (Verification Gate):** `docker compose config --quiet`
- **Ghi chú:** Đặt tại thư mục gốc & đồng bộ infra/docker-compose.yml

### `INF-004` — Cấu hình Apache Kafka 3.7 chế độ KRaft (không ZooKeeper), dual-listener (9092/29092) & khởi tạo topics
- **User Story:** `CSLA-01-US-002` | **Mô-đun:** Message Broker Kafka KRaft | **Loại công việc:** Hạ tầng Message Broker
- **Người phụ trách:** **La Văn Hiến** | **Giai đoạn:** `Sprint 2` (`Đợt 2`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** FR-01, NFR-02, ADR-02; Bảng 3.8
- **Task tiên quyết (Depends on):** `INF-003`
- **Mở khóa cho (Unlocks):** `INF-006`, `INF-008`, `STR-004`, `STR-014`
- **Tệp mục tiêu dự kiến:** `docker-compose.yml`
- **Kết quả kỳ vọng (Definition of Done):** Broker chạy ổn định với HEAP 512MB, tự động tạo sẵn topic raw-logs (3 partitions) và dead-letter-queue (1 partition)
- **Cổng kiểm chứng (Verification Gate):** `docker compose up -d kafka kafka-init && docker compose ps kafka`
- **Ghi chú:** Cho phép cả container lẫn máy host kết nối bắn tải

### `INF-005` — Cấu hình containers Elasticsearch 8.x (Heap 1GB), PostgreSQL 16, Redis 7 kèm volumes & tệp .env.example
- **User Story:** `CSLA-01-US-002` | **Mô-đun:** Hạ tầng Lưu trữ & Biến môi trường | **Loại công việc:** Triển khai & Đóng gói
- **Người phụ trách:** **La Văn Hiến** | **Giai đoạn:** `Sprint 2` (`Đợt 2`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** ADR-03, ADR-04; Bảng 3.8, Phụ lục B
- **Task tiên quyết (Depends on):** `INF-003`
- **Mở khóa cho (Unlocks):** `INF-007`, `API-002`
- **Tệp mục tiêu dự kiến:** `docker-compose.yml`, `.env.example`
- **Kết quả kỳ vọng (Definition of Done):** 3 kho dữ liệu khởi chạy healthy với giới hạn RAM chuẩn Bảng 3.8; .env.example khai báo đủ khóa JWT, Telegram, SMTP, DB
- **Cổng kiểm chứng (Verification Gate):** `docker compose up -d postgres redis elasticsearch && docker compose ps`
- **Ghi chú:** Khớp Bước 2 & Bước 3 trong Phụ lục B

### `INF-006` — Cấu hình Fluent Bit (fluent-bit.conf, parsers.conf) bật đệm đĩa cục bộ <= 500 MB & giới hạn RAM <= 150 MB
- **User Story:** `CSLA-02-US-001` | **Mô-đun:** Thu thập Log (Fluent Bit) | **Loại công việc:** Hạ tầng Thu thập Log
- **Người phụ trách:** **La Văn Hiến** | **Giai đoạn:** `Sprint 2` (`Đợt 2`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** FR-01, NFR-03; TC-F01, TC-NFR03
- **Task tiên quyết (Depends on):** `INF-004`
- **Mở khóa cho (Unlocks):** `INF-010`
- **Tệp mục tiêu dự kiến:** `infra/fluent-bit/fluent-bit.conf`, `infra/fluent-bit/parsers.conf`, `docker-compose.yml`
- **Kết quả kỳ vọng (Definition of Done):** Fluent Bit theo dõi /var/log/csla/*.log, bật storage.type filesystem đẩy bất đồng bộ vào Kafka và đạt CPU <= 3%, RAM <= 150 MB
- **Cổng kiểm chứng (Verification Gate):** `docker compose up -d fluent-bit && docker stats --no-stream fluent-bit`
- **Ghi chú:** Bảo đảm 0% mất log khi dừng Kafka tạm thời

### `INF-007` — Viết script init-es-ilm.sh tự động nạp chính sách Elasticsearch ILM 4 tầng & Index Template logs-*
- **User Story:** `CSLA-05-US-002` | **Mô-đun:** Tự động hóa Vòng đời ILM | **Loại công việc:** Cấu hình Kho Log & ILM
- **Người phụ trách:** **Nguyễn Văn Nghiệp** | **Giai đoạn:** `Sprint 2` (`Đợt 2`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** FR-05, NFR-04, NFR-07; Bảng 3.10, 3.11
- **Task tiên quyết (Depends on):** `INF-005`, `STR-012`
- **Mở khóa cho (Unlocks):** `STR-017`, `API-015`
- **Tệp mục tiêu dự kiến:** `infra/elasticsearch/init-es-ilm.sh`, `docker-compose.yml`
- **Kết quả kỳ vọng (Definition of Done):** Tự động đăng ký csla-ilm-policy (Hot 1-7d, Warm 8-30d, Cold 31-90d best_compression, Delete >90d) ngay khi ES khởi động
- **Cổng kiểm chứng (Verification Gate):** `Invoke-RestMethod http://localhost:9200/_ilm/policy/csla-ilm-policy`
- **Ghi chú:** Phục vụ lưu trữ phân tầng & nén giảm >= 60%

### `INF-008` — Xây dựng khung CLI apps/log-generator (TypeScript) sinh mẫu log đa định dạng cho 100–500 máy chủ giả lập
- **User Story:** `CSLA-02-US-002` | **Mô-đun:** Công cụ Sinh tải (Log Generator) | **Loại công việc:** Công cụ Giả lập Tải
- **Người phụ trách:** **La Văn Hiến** | **Giai đoạn:** `Sprint 3` (`Đợt 4`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** FR-01, FR-02; Mục 3.4.3a, Mục 5.1.1
- **Task tiên quyết (Depends on):** `STR-001`, `INF-004`
- **Mở khóa cho (Unlocks):** `INF-009`
- **Tệp mục tiêu dự kiến:** `apps/log-generator/package.json`, `apps/log-generator/src/templates.ts`, `apps/log-generator/src/main.ts`
- **Kết quả kỳ vọng (Definition of Done):** Tạo bộ sinh dữ liệu thực tế cho các dịch vụ auth, cart, order, payment ở cả 4 dạng: JSON, Nginx, Syslog và Multiline Exception
- **Cổng kiểm chứng (Verification Gate):** `npm run build --workspace=apps/log-generator`
- **Ghi chú:** Hỗ trợ chạy trực tiếp bằng npm hoặc qua Docker profile

### `INF-009` — Hiện thực chế độ bắn bão log tốc độ cao (--rate=100000) dùng Kafka batching & khóa phân vùng service:host
- **User Story:** `CSLA-02-US-002` | **Mô-đun:** Công cụ Sinh tải (Log Generator) | **Loại công việc:** Công cụ Giả lập Tải
- **Người phụ trách:** **La Văn Hiến** | **Giai đoạn:** `Sprint 3` (`Đợt 4`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** NFR-02, NFR-05, QAS-02, R2; Phụ lục B
- **Task tiên quyết (Depends on):** `INF-008`
- **Mở khóa cho (Unlocks):** `INF-010`
- **Tệp mục tiêu dự kiến:** `apps/log-generator/src/producer.ts`, `apps/log-generator/src/main.ts`
- **Kết quả kỳ vọng (Definition of Done):** Đạt lưu lượng đẩy >= 100.000 sự kiện/phút (~1.670 events/s), phân bố đều qua 3 partitions và hiển thị đồng hồ đo throughput thực tế
- **Cổng kiểm chứng (Verification Gate):** `npm run log-generator -- --rate=100000 --duration=5`
- **Ghi chú:** Áp dụng giải pháp giảm thiểu rủi ro R2 (Bảng 4.4)

### `INF-010` — Bổ sung các cờ kịch bản kiểm thử chuyên biệt: --fatal-burst, --pii-sample, --malformed-rate & --mode=file
- **User Story:** `CSLA-02-US-002` | **Mô-đun:** Công cụ Sinh tải (Log Generator) | **Loại công việc:** Công cụ Giả lập Tải
- **Người phụ trách:** **La Văn Hiến** | **Giai đoạn:** `Sprint 3` (`Đợt 4`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `2`
- **Ánh xạ Báo cáo:** Bảng 5.1, Bảng 5.2, Phụ lục B
- **Task tiên quyết (Depends on):** `INF-006`, `INF-009`
- **Mở khóa cho (Unlocks):** `INF-012`
- **Tệp mục tiêu dự kiến:** `apps/log-generator/src/main.ts`, `apps/log-generator/src/scenarios.ts`
- **Kết quả kỳ vọng (Definition of Done):** Cho phép kích hoạt chính xác 100 lỗi FATAL trùng lặp, bơm dữ liệu nhạy cảm PII, pha 10% log hỏng cú pháp hoặc ghi ra file cho Agent
- **Cổng kiểm chứng (Verification Gate):** `npm run log-generator -- --fatal-burst=true --duplicates=100`
- **Ghi chú:** Điều khiển linh hoạt từng bài test khi bảo vệ Demo

### `INF-011` — Cấu hình Nginx Reverse Proxy (infra/nginx/nginx.conf) mở cổng :3000 & thiết lập Rate Limiting
- **User Story:** `CSLA-06-US-003` | **Mô-đun:** Cổng Giao tiếp Nginx Proxy | **Loại công việc:** Hạ tầng Mạng & Bảo mật
- **Người phụ trách:** **La Văn Hiến** | **Giai đoạn:** `Sprint 5` (`Đợt 8`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** NFR-08; Bảng 3.5, Bảng 3.6, Phụ lục B
- **Task tiên quyết (Depends on):** `API-018`, `WEB-007`, `WEB-008`, `WEB-009`
- **Mở khóa cho (Unlocks):** `INF-012`
- **Tệp mục tiêu dự kiến:** `infra/nginx/nginx.conf`, `docker-compose.yml`
- **Kết quả kỳ vọng (Definition of Done):** Định tuyến thống nhất giao diện React SPA và /api/v1/*, cấu hình limit_req_zone chống spam mà vẫn đáp ứng 50 users đồng thời
- **Cổng kiểm chứng (Verification Gate):** `Truy cập http://localhost:3000 phục vụ SPA & proxy /api/v1/*`
- **Ghi chú:** Cổng truy cập http://localhost:3000 khớp Phụ lục B

### `INF-012` — Viết Dockerfiles multi-stage (Node 20 Alpine) tối ưu kích thước image cho 3 dịch vụ NestJS, Web & Generator
- **User Story:** `CSLA-06-US-003` | **Mô-đun:** Đóng gói Container Ứng dụng | **Loại công việc:** Triển khai & Đóng gói
- **Người phụ trách:** **La Văn Hiến** | **Giai đoạn:** `Sprint 5` (`Đợt 8`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `2`
- **Ánh xạ Báo cáo:** NFR-05; Bảng 3.5, Mục 5.1.1
- **Task tiên quyết (Depends on):** `INF-011`, `INF-010`
- **Mở khóa cho (Unlocks):** `STR-011`, `STR-018`, `API-019`
- **Tệp mục tiêu dự kiến:** `apps/api-service/Dockerfile`, `apps/alert-service/Dockerfile`, `apps/log-worker-service/Dockerfile`, `apps/web-dashboard/Dockerfile`, `apps/log-generator/Dockerfile`
- **Kết quả kỳ vọng (Definition of Done):** Tất cả dịch vụ ứng dụng build sạch sẽ, dung lượng nhẹ, khởi động nhanh và kết nối thông suốt trong mạng Docker Compose
- **Cổng kiểm chứng (Verification Gate):** `docker compose up -d --build (tất cả container Up & RAM <= 5.2 GB)`
- **Ghi chú:** Đảm bảo lệnh docker compose up -d --build chạy trơn tru

### `INF-013` — Viết script kiểm thử tự động 9 kịch bản chức năng Bảng 5.1 (TC-F01 đến TC-F09)
- **User Story:** `CSLA-09-US-003` | **Mô-đun:** Kiểm thử Tự động Chương 5 | **Loại công việc:** Kiểm thử & Đo đạc
- **Người phụ trách:** **La Văn Hiến** | **Giai đoạn:** `Sprint 6` (`Đợt 9`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** Mục 5.2.1 (Bảng 5.1: TC-F01..TC-F09)
- **Task tiên quyết (Depends on):** `STR-011`, `STR-018`, `API-019`
- **Mở khóa cho (Unlocks):** `INF-014`, `INF-015`
- **Tệp mục tiêu dự kiến:** `scripts/verify-ch5.ts`
- **Kết quả kỳ vọng (Definition of Done):** Tự động kiểm chứng từ đệm đĩa Fluent Bit, che PII, bắt lỗi FATAL, khử trùng lặp, ILM, tìm kiếm, báo cáo, observability đến RBAC 403
- **Cổng kiểm chứng (Verification Gate):** `Chạy kiểm thử tự động đạt PASS cho TC-F01..TC-F09`
- **Ghi chú:** Tự động xuất trạng thái PASS/FAIL kèm bằng chứng

### `INF-014` — Thực thi đo đạc hiệu năng độ trễ cảnh báo <= 30s (TC-NFR01) & chịu tải 100k/phút + Failover <= 15s (TC-NFR02)
- **User Story:** `CSLA-09-US-003` | **Mô-đun:** Kiểm thử Tự động Chương 5 | **Loại công việc:** Kiểm thử Hiệu năng & Chịu lỗi
- **Người phụ trách:** **La Văn Hiến** | **Giai đoạn:** `Sprint 6` (`Đợt 9`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** Mục 5.2.2 (Bảng 5.2: TC-NFR01, TC-NFR02)
- **Task tiên quyết (Depends on):** `INF-013`
- **Mở khóa cho (Unlocks):** `INF-016`
- **Tệp mục tiêu dự kiến:** `scripts/verify-ch5.ts`
- **Kết quả kỳ vọng (Definition of Done):** Đo p99 độ trễ từ lúc sinh log đến khi gửi Telegram; bắn 100k events/phút kết hợp dừng 1 worker xác nhận failover <= 15s và 0% mất log
- **Cổng kiểm chứng (Verification Gate):** `Đo thực tế TC-NFR01 (<= 30s) & TC-NFR02 (100k/phút, Failover <= 15s, 0% loss)`
- **Ghi chú:** Kịch bản trọng tâm nhóm ưu tiên 1 (Must-have)

### `INF-015` — Đo cô lập tài nguyên Agent/DB (TC-NFR03), tải 50 tìm kiếm đồng thời p95 <= 3s (TC-NFR04) & 100% DLQ (TC-NFR05)
- **User Story:** `CSLA-09-US-003` | **Mô-đun:** Kiểm thử Tự động Chương 5 | **Loại công việc:** Kiểm thử Hiệu năng & Observability
- **Người phụ trách:** **La Văn Hiến** | **Giai đoạn:** `Sprint 6` (`Đợt 9`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** Mục 5.2.2 (Bảng 5.2: TC-NFR03..TC-NFR05)
- **Task tiên quyết (Depends on):** `INF-013`
- **Mở khóa cho (Unlocks):** `INF-016`
- **Tệp mục tiêu dự kiến:** `scripts/verify-ch5.ts`
- **Kết quả kỳ vọng (Definition of Done):** Thu thập số liệu docker stats của Fluent Bit, xác nhận 0% query DB nghiệp vụ, đo p95 50 requests search và đếm chính xác bản ghi DLQ
- **Cổng kiểm chứng (Verification Gate):** `Đo thực tế TC-NFR03 (Agent <= 150MB, 0% DB query), TC-NFR04 (p95 <= 3s), TC-NFR05 (100% DLQ)`
- **Ghi chú:** Ghi nhận số đo định lượng trung thực trên máy Demo

### `INF-016` — Kiểm chứng tỷ lệ nén ILM >= 60%, Hot-reload 0s downtime, 100% PII masked (TC-NFR06) & xuất báo cáo số liệu
- **User Story:** `CSLA-09-US-003` | **Mô-đun:** Kiểm thử Tự động Chương 5 | **Loại công việc:** Kiểm thử Bảo mật & Vòng đời
- **Người phụ trách:** **La Văn Hiến** | **Giai đoạn:** `Sprint 6` (`Đợt 9`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `2`
- **Ánh xạ Báo cáo:** Mục 5.2.2 (Bảng 5.2: TC-NFR06)
- **Task tiên quyết (Depends on):** `INF-014`, `INF-015`
- **Mở khóa cho (Unlocks):** `INF-017`
- **Tệp mục tiêu dự kiến:** `scripts/verify-ch5.ts`, `docs/Ket-qua-kiem-thu-Chuong-5.md`
- **Kết quả kỳ vọng (Definition of Done):** Hoàn tất script npm run verify:ch5 sinh tự động tệp tổng hợp kết quả docs/Ket-qua-kiem-thu-Chuong-5.md
- **Cổng kiểm chứng (Verification Gate):** `npm run verify:ch5 xuất trọn bộ bảng kết quả đo đạc Chương 5`
- **Ghi chú:** Không phải bấm đồng hồ hay đếm bản ghi thủ công

### `INF-017` — Chụp bộ ảnh minh chứng Hình 5.1 – 5.4 và điền toàn bộ số đo thực tế vào Bảng 5.1, Bảng 5.2 & Phụ lục D
- **User Story:** `CSLA-09-US-003` | **Mô-đun:** Nghiệm thu & Tài liệu Chương 5 | **Loại công việc:** Viết tài liệu & Minh chứng
- **Người phụ trách:** **La Văn Hiến** | **Giai đoạn:** `Sprint 6` (`Đợt 9`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `2`
- **Ánh xạ Báo cáo:** Mục 5.1.3, Mục 5.2, Phụ lục B, Phụ lục D
- **Task tiên quyết (Depends on):** `INF-016`
- **Mở khóa cho (Unlocks):** `INF-018`
- **Tệp mục tiêu dự kiến:** `docs/Ket-qua-kiem-thu-Chuong-5.md`, `docs/screenshots/`
- **Kết quả kỳ vọng (Definition of Done):** Hoàn thiện đầy đủ hình ảnh giao diện, ảnh tin nhắn Telegram thực tế và bảng kết quả kiểm thử trong Báo cáo cuối kỳ
- **Cổng kiểm chứng (Verification Gate):** `Hoàn tất chụp Hình 5.1–5.4 và điền số liệu Bảng 5.1, 5.2, Phụ lục D`
- **Ghi chú:** Đầu ra hoàn chỉnh phần trách nhiệm của La Văn Hiến

### `INF-018` — Điều phối chạy tích hợp End-to-End toàn nhóm, đối chiếu 5 kịch bản ATAM & diễn tập kịch bản thuyết trình Demo
- **User Story:** `CSLA-09-US-003` | **Mô-đun:** Tích hợp & Diễn tập Bảo vệ | **Loại công việc:** Quản lý & Nghiệm thu
- **Người phụ trách:** **Vũ Anh Minh** | **Giai đoạn:** `Sprint 6` (`Đợt 9`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** Chương 4 (Bảng 4.2a–4.2e), Chương 5
- **Task tiên quyết (Depends on):** `INF-017`
- **Mở khóa cho (Unlocks):** Điểm cuối nhánh / Nghiệm thu
- **Tệp mục tiêu dự kiến:** `README.md`, `STATE.md`
- **Kết quả kỳ vọng (Definition of Done):** Cả 5 thành viên chạy thông suốt luồng Demo từ bắn bão log -> cảnh báo Telegram -> điều tra <= 3 clicks -> xuất báo cáo
- **Cổng kiểm chứng (Verification Gate):** `100% (64/64) tasks Hoàn thành, sẵn sàng bảo vệ học phần`
- **Ghi chú:** Trưởng nhóm chủ trì rà soát tổng thể trước bảo vệ
