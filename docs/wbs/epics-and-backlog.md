# Danh mục Vai trò, Epics, Quy tắc Kiến trúc & Product Backlog (CSLA)

> Tài liệu tham chiếu tách trực tiếp từ 4 sheets: `User Roles`, `Epics`, `Business Rules` và `Product Backlog` của file Excel kế hoạch triển khai Demo (Sinh viên thực hiện: **La Văn Hiến**).

## 1. Vai trò Hệ thống & Tác nhân (User Roles)

| Mã | Tên vai trò | Quyền hạn trọng tâm | Giới hạn & Ràng buộc |
| :-: | :--- | :--- | :--- |
| `VT-01` | **Admin (Quản trị viên hệ thống)** | Quản trị tài khoản & 3 vai trò RBAC; tạo/sửa/bật tắt quy tắc cảnh báo động (POST/PUT /api/v1/alert-rules); xem/tải báo cáo ngày; tra cứu log toàn văn; giám sát trang Pipeline Observability & chính sách ILM. | Không truy cập thông tin PII gốc đã bị che giấu từ tầng chuẩn hóa; mọi thao tác chỉnh sửa quy tắc cảnh báo đều bị ghi vết vào bảng audit_logs. |
| `VT-02` | **SRE / Developer (Kỹ sư vận hành & Lập trình viên)** | Nhận cảnh báo Telegram/Email kèm Deep-link; tra cứu & lọc đa chiều log toàn văn (POST /api/v1/logs/search); xem Stack Trace & truy vết trace_id; quản lý trạng thái sự cố; cấu hình ngưỡng cảnh báo kỹ thuật và xem trang Pipeline Observability. | Không có quyền quản trị tài khoản người dùng hoặc thay đổi phân quyền RBAC cấp hệ thống; không đọc được dữ liệu mật khẩu/token gốc đã bị masking. |
| `VT-03` | **IT Manager (Quản lý CNTT)** | Đăng nhập Dashboard với vai trò Manager; xem danh sách sự cố tổng hợp (GET /api/v1/incidents); xem biểu đồ xu hướng lỗi, chỉ số cam kết SLA và tải báo cáo ngày PDF/Excel (GET /api/v1/reports/daily & export). | Bị chặn (HTTP 403 Forbidden) khi truy cập các API cấu hình quy tắc cảnh báo hệ thống, xem log chi tiết nhạy cảm hoặc can thiệp tham số hạ tầng Pipeline. |
| `VT-04` | **Log Source & Agent (Cụm máy chủ nguồn / Fluent Bit & Log Generator)** | Đọc luồng file log / sinh sự kiện đa định dạng (Syslog, Nginx, JSON, Multiline Stack-trace); lưu tạm vào Local Disk Buffer (<= 500 MB) khi mất kết nối và truyền bù bất đồng bộ lên topic raw-logs. | Tuyệt đối không mở kết nối hay chạy truy vấn vào CSDL nghiệp vụ (0% query Operational DB); bị giới hạn cứng tài nguyên CPU <= 3%, RAM <= 150 MB. |
| `VT-05` | **External Alert Channels (Telegram Bot API & Email SMTP)** | Tiếp nhận HTTPS POST từ TelegramChannel hoặc giao thức SMTP từ EmailChannel để hiển thị cảnh báo kèm mã lỗi, host, service, số lần lặp và liên kết Deep-link. | Được bảo vệ bởi khóa khử trùng lặp Redis (SET NX EX 60s) để không bị tràn giới hạn Rate Limit của Telegram API khi xảy ra bão lỗi. |
| `VT-06` | **Developer / QA (Sinh viên thực hiện — La Văn Hiến)** | Phát triển 3 dịch vụ NestJS, React Web Dashboard, Fluent Bit/Kafka/Nginx/ES ILM config, công cụ log-generator và bộ script đo kiểm tự động Chương 5. | Tuân thủ giới hạn phần cứng máy Demo (~14 GB RAM -> giới hạn cụm container ~5 GB RAM) và phạm vi học phần KTV332. |

---

## 2. Nhóm Chức năng Lớn (9 Epics: `CSLA-01` → `CSLA-09`)

| Mã Epic | Tên Epic | Ánh xạ Báo cáo | Điều kiện hoàn thành (DoD) | Ưu tiên |
| :---: | :--- | :--- | :--- | :---: |
| `CSLA-01` | **Kiến trúc Monorepo, Hạ tầng Docker Compose & Cụm đệm Kafka KRaft** | FR-01, NFR-02, NFR-05; ADR-01, ADR-02; Mục 3.4.3, Bảng 3.8 | Toàn bộ container khởi chạy healthy; Kafka KRaft tạo đủ topic; tổng RAM cụm hạ tầng nằm trong ngưỡng 4.5–5.2 GB. | Bắt buộc |
| `CSLA-02` | **Thu thập Nhật ký Siêu nhẹ (Fluent Bit) & Công cụ Giả lập Tải (Log Generator)** | FR-01, NFR-02, NFR-03, NFR-05; QAS-02; Mục 5.1, Phụ lục B | Ngắt mạng Kafka 30s rồi bật lại không mất log (TC-F01); log-generator đạt lưu lượng >= 100.000 events/phút ổn định. | Bắt buộc |
| `CSLA-03` | **Luồng Chuẩn hóa Đa định dạng, Ẩn danh PII & Hàng đợi lỗi DLQ (Cold Path Worker)** | FR-02, NFR-05, NFR-06, NFR-08; QAS-02, QAS-05; Bảng 3.10, 3.14 | 100% mật khẩu/token/email/SĐT bị che thành *** (TC-F02); 100% log sai định dạng được giữ tại DLQ (TC-NFR05); tắt 1 worker rebalance <= 15s. | Bắt buộc |
| `CSLA-04` | **Luồng Cảnh báo Thời gian thực Hot Path, Khử trùng lặp Redis & Telegram/SMTP** | FR-03, FR-04, NFR-01, NFR-07; QAS-01; ADR-02, ADR-04; Hình 3.6 | Bắn 100 log FATAL trùng trong 10s chỉ gửi đúng 1 tin nhắn Telegram kèm Deep-link, độ trễ toàn trình <= 30s và incident_count tăng đúng 100 (TC-F03, TC-F04, TC-NFR01). | Bắt buộc |
| `CSLA-05` | **Kho Lưu trữ Phân tầng Elasticsearch 8.x & Quản lý Vòng đời Tự động (Auto-ILM)** | FR-05, NFR-03, NFR-04, NFR-07; QAS-03; ADR-03; Bảng 3.10, 3.11 | 0% truy vấn log chạm CSDL nghiệp vụ; chỉ mục pha Cold nén giảm >= 60% dung lượng và chính sách xóa > 90 ngày hoạt động tự động (TC-F05, TC-NFR06). | Bắt buộc |
| `CSLA-06` | **CSDL Quản trị PostgreSQL 16 (6 bảng), Xác thực JWT, Phân quyền RBAC & Nginx Proxy** | FR-09, NFR-08; ADR-01; Bảng 3.9, Mục 5.1.2, Bảng PL.1 | Đăng nhập thành công cả 3 tài khoản mẫu; Manager gọi API tạo/sửa rule bị chặn HTTP 403; cập nhật rule không cần restart (TC-F09). | Bắt buộc |
| `CSLA-07` | **Tìm kiếm Nhật ký Toàn văn, Bộ đệm Redis Cache 30s & Giao diện Log Explorer** | FR-06, NFR-02, NFR-09; QAS-04; ADR-04; Hình 3.7, Bảng 3.12 | 50 yêu cầu tìm kiếm đồng thời đạt p95 <= 3s (TC-NFR04); nhấp từ Deep-link Telegram tới dòng log gốc và lọc trace_id trong <= 3 clicks (TC-F06). | Bắt buộc |
| `CSLA-08` | **Tổng hợp Báo cáo Vận hành Định kỳ theo Lô (Cold Path Batch Cron & Xuất PDF/Excel)** | FR-07, NFR-02, NFR-03; QAS-04; Mục 3.4.4, Bảng 3.12, Bảng PL.1 | Xuất và tải thành công tệp báo cáo PDF & Excel chứa chỉ số SLA và Top 10 lỗi; xác nhận 0% truy vấn vào CSDL nghiệp vụ (TC-F07, TC-NFR03). | Quan trọng |
| `CSLA-09` | **Giám sát Sức khỏe Nội tại (Pipeline Observability) & Bộ Kiểm thử Tự động Chương 5** | FR-08, NFR-06; QAS-05; Chương 5 (Bảng 5.1, Bảng 5.2), Phụ lục D | Dashboard Observability cập nhật <= 10s (TC-F08); toàn bộ 15 kịch bản TC-F01..09 & TC-NFR01..06 đạt PASS và có đủ báo cáo số đo + ảnh chụp minh chứng. | Bắt buộc |

---

## 3. Quy tắc Kiến trúc & Nghiệp vụ Sống còn (`BR-01` → `BR-12`)

| Mã quy tắc | Tên quy tắc | Kết quả bắt buộc đạt được (Then) | Cơ chế bảo vệ (Guard / Else) |
| :---: | :--- | :--- | :--- |
| `BR-01` | **[Ràng buộc sống còn] Cô lập tuyệt đối CSDL nghiệp vụ & Giới hạn tài nguyên Agent** | 0% kết nối hoặc câu lệnh truy vấn phân tích log chạm vào CSDL nghiệp vụ; container Fluent Bit luôn giữ CPU <= 3% và RAM <= 150 MB. | Từ chối mọi thiết kế đọc/ghi log chung trên Operational DB; giới hạn cứng mem_limit: 150m trên Docker Compose. |
| `BR-02` | **[ADR-01 & ADR-02] Phân tách độc lập luồng Hot Path (<= 30s) và Cold Path qua Kafka** | alert-service xử lý ngay trên RAM để phát cảnh báo <= 30s mà không phải chờ log-worker-service chuẩn hóa, ghi đĩa hay chạy báo cáo lô. | Không bao giờ gộp chung xử lý cảnh báo khẩn với tiến trình ghi lô/tổng hợp báo cáo gây nghẽn dây chuyền. |
| `BR-03` | **[ADR-04] Khử trùng lặp cảnh báo nguyên tử trên Redis (TTL 60 giây)** | Lần đầu tiên (Redis trả OK): tạo Incident mới và gửi cảnh báo Telegram/Email ngay. Các lần trùng trong 60s: chỉ tăng incident_count trong PostgreSQL, không gửi thêm tin nhắn. | Ngăn chặn triệt để hiện tượng bão chuông thông báo (Alert Storm / Fatigue) và tránh chạm Rate Limit của Telegram Bot API. |
| `BR-04` | **[Bảo mật NFR-08] Ẩn danh 100% thông tin nhạy cảm PII trước khi ghi đĩa** | Thay thế 100% giá trị nhạy cảm bằng chuỗi '***', đặt cờ raw_masked = true rồi mới lưu trữ vào chỉ mục Elasticsearch. | Tuyệt đối không ghi log thô chưa qua kiểm duyệt PII xuống đĩa cứng hoặc trả về trên giao diện tìm kiếm. |
| `BR-05` | **[Chịu lỗi QAS-05] Cô lập 100% nhật ký sai định dạng vào Dead-Letter Queue (DLQ)** | Bắt ngoại lệ an toàn, đóng gói dòng log gốc kèm lý do lỗi đẩy sang topic dead-letter-queue và tăng biến đếm lỗi parse trên trang Observability. | 0% bản ghi lỗi bị mất trắng; đường ống chính tiếp tục xử lý mượt mà các bản ghi hợp lệ tiếp theo. |
| `BR-06` | **[Bảo mật RBAC] Kiểm soát truy cập theo 3 vai trò & Nhật ký kiểm toán (Audit Log)** | Token hợp lệ & đúng vai trò -> cho phép thực thi (và ghi audit_logs nếu là thao tác thay đổi cấu hình). | Thiếu/hết hạn token -> trả HTTP 401 Unauthorized; sai vai trò (như Manager gọi tạo rule hoặc tìm kiếm log thô) -> trả HTTP 403 Forbidden. |
| `BR-07` | **[ADR-04 & Nginx] Bộ đệm kết quả tìm kiếm Redis (TTL 30s) & Giới hạn tần suất truy cập** | Cache Hit: trả kết quả JSON trong vài mili-giây từ Redis. Cache Miss: truy vấn Elasticsearch Query DSL + Histogram rồi lưu SETEX 30s. | Nếu một IP gửi request vượt ngưỡng bảo vệ bất thường của Nginx -> từ chối sớm với mã HTTP 429 Too Many Requests. |
| `BR-08` | **[ADR-03] Quản lý vòng đời dữ liệu tự động 4 tầng qua Elasticsearch ILM (30–90 ngày)** | 1–7 ngày: tầng Hot (tìm kiếm <= 3s); 8–30 ngày: tầng Warm (readonly, forcemerge); 31–90 ngày: tầng Cold (nén best_compression giảm >= 60%); > 90 ngày: tự động xóa vĩnh viễn. | Ngăn chặn nguy cơ đầy ổ cứng làm ngừng trệ đường ống tiếp nhận log. |
| `BR-09` | **[Cold Path Batch] Lập lịch tổng hợp báo cáo ngày độc lập lúc 01:00 AM hoàn tất trước 07:00 AM** | Thực thi truy vấn thống kê trên chỉ mục ngày hôm trước, tính SLA %, tỷ lệ lỗi, Top 10 mã lỗi, lưu file PDF/Excel và sẵn sàng trước 07:00 sáng. | Không gây tranh chấp tài nguyên làm trễ luồng cảnh báo nhanh Hot Path (vẫn giữ <= 30s). |
| `BR-10` | **[NFR-06] Tự giám sát sức khỏe đường ống (Pipeline Self-Observability <= 10 giây)** | api-service thu thập và làm mới Queue Backlog (Consumer Lag), tốc độ tiếp nhận, tỷ lệ lỗi parse/DLQ và % ổ cứng Elasticsearch mỗi <= 10 giây; phát cảnh báo nội bộ khi đĩa >= 80%. | Giúp kỹ sư SRE phát hiện sớm hiện tượng lệch tải hoặc thay đổi định dạng log nguồn trong <= 60 giây. |
| `BR-11` | **[NFR-07] Cập nhật nóng quy tắc cảnh báo động (0 giây Downtime)** | api-service ghi DB, lưu audit_logs và phát tín hiệu Redis Pub/Sub để alert-service nạp lại bộ rule trên RAM ngay lập tức với 0s downtime. | Không yêu cầu khởi động lại container alert-service làm gián đoạn luồng canh gác sự cố. |
| `BR-12` | **[Usability NFR-09] Truy vết dòng log gốc gây sự cố trong <= 3 thao tác click chuột** | (Click 1) Nhấp Deep-link mở Log Explorer đã lọc sẵn host/service/thời gian -> (Click 2) Nhấp dòng log bung xem payload & Stack Trace -> (Click 3) Nhấp 'Filter by trace_id' xem toàn chuỗi giao dịch. | Loại bỏ việc phải gõ lại bộ lọc thủ công qua nhiều màn hình phức tạp. |

---

## 4. Product Backlog (22 User Stories — Tổng 200 Story Points)

| Mã Story | Epic | Tên User Story | Phân hệ | Sprint | SP | Phụ thuộc |
| :---: | :---: | :--- | :--- | :---: | :-: | :--- |
| `CSLA-01-US-001` | `CSLA-01` | Chuẩn hóa đặc tả kỹ thuật bản Demo & Khởi tạo cấu trúc Monorepo + Shared DTOs | Infra & Testing, Stream & Worker, API & Storage | Sprint 2 | **11** | Không |
| `CSLA-01-US-002` | `CSLA-01` | Đóng gói cụm hạ tầng Docker Compose giới hạn RAM (~5 GB) & Apache Kafka KRaft | Infra & Testing | Sprint 2 | **9** | CSLA-01-US-001 |
| `CSLA-02-US-001` | `CSLA-02` | Cấu hình Log Agent Fluent Bit siêu nhẹ kèm bộ đệm đĩa cục bộ chống mất log | Infra & Testing | Sprint 2 | **3** | CSLA-01-US-002 |
| `CSLA-02-US-002` | `CSLA-02` | Xây dựng công cụ giả lập sinh tải bão log 100.000 sự kiện/phút & các cờ kịch bản lỗi | Infra & Testing | Sprint 3 | **8** | CSLA-01-US-002 |
| `CSLA-03-US-001` | `CSLA-03` | Xây dựng bộ lọc Regex tuyến tính che giấu 100% dữ liệu nhạy cảm PII trước khi ghi đĩa | Stream & Worker | Sprint 2 | **3** | CSLA-01-US-001 |
| `CSLA-03-US-002` | `CSLA-03` | Phân tích cú pháp đa định dạng (Factory/Strategy) & Cô lập 100% log hỏng sang DLQ | Stream & Worker | Sprint 3 | **12** | CSLA-03-US-001 |
| `CSLA-04-US-001` | `CSLA-04` | Đối khớp quy tắc lỗi nghiêm trọng trên RAM (Hot Path) & Khử trùng lặp nguyên tử Redis 60s | Stream & Worker | Sprint 3 | **16** | CSLA-06-US-001 |
| `CSLA-04-US-002` | `CSLA-04` | Chuyển phát cảnh báo tức thời qua Telegram Bot thật (kèm Deep-link) và Email SMTP | Stream & Worker | Sprint 3 | **10** | CSLA-04-US-001 |
| `CSLA-04-US-003` | `CSLA-04` | Cập nhật nóng quy tắc cảnh báo động (Hot-Reload 0s Downtime) qua Redis Pub/Sub | Stream & Worker, API & Storage | Sprint 5 | **10** | CSLA-04-US-001, CSLA-06-US-002 |
| `CSLA-05-US-001` | `CSLA-05` | Ghi lô tốc độ cao (Bulk Indexing) dữ liệu log chuẩn hóa vào Elasticsearch theo ngày | Stream & Worker | Sprint 3 | **4** | CSLA-03-US-002 |
| `CSLA-05-US-002` | `CSLA-05` | Thiết lập chính sách Elasticsearch ILM 4 tầng (Hot/Warm/Cold nén >= 60%/Delete > 90 ngày) | Infra & Testing, API & Storage | Sprint 2 | **6** | CSLA-01-US-002 |
| `CSLA-06-US-001` | `CSLA-06` | Triển khai CSDL quản trị PostgreSQL 16 gồm 6 bảng chuẩn Prisma & Seed 3 tài khoản mẫu | API & Storage | Sprint 2 | **6** | CSLA-01-US-002 |
| `CSLA-06-US-002` | `CSLA-06` | Xác thực Stateless JWT, Phân quyền RBAC 3 vai trò & Ghi vết Nhật ký Kiểm toán (Audit Log) | API & Storage, Web Dashboard | Sprint 4 | **14** | CSLA-06-US-001 |
| `CSLA-06-US-003` | `CSLA-06` | Định tuyến cổng giao tiếp duy nhất qua Nginx Reverse Proxy (:3000) & Rate Limiting | Infra & Testing | Sprint 5 | **5** | CSLA-06-US-002 |
| `CSLA-07-US-001` | `CSLA-07` | API Tìm kiếm Log toàn văn đa chiều kết hợp Histogram & Bộ đệm Redis Cache TTL 30s | API & Storage | Sprint 4 | **7** | CSLA-05-US-001, CSLA-06-US-002 |
| `CSLA-07-US-002` | `CSLA-07` | Giao diện Log Explorer trực quan, Biểu đồ Histogram & Điều tra từ Deep-link <= 3 clicks | Web Dashboard | Sprint 4 | **12** | CSLA-07-US-001 |
| `CSLA-07-US-003` | `CSLA-07` | Quản lý Hồ sơ Sự cố đã khử trùng lặp (Incidents API & Giao diện theo dõi sự cố) | API & Storage, Web Dashboard | Sprint 4 | **6** | CSLA-04-US-001, CSLA-06-US-002 |
| `CSLA-08-US-001` | `CSLA-08` | Tiến trình Cron Job 01:00 AM tổng hợp thống kê ngày độc lập trên kho Elasticsearch | API & Storage | Sprint 5 | **4** | CSLA-05-US-001, CSLA-06-US-001 |
| `CSLA-08-US-002` | `CSLA-08` | Kết xuất tệp Báo cáo Vận hành định dạng PDF / Excel & Giao diện Báo cáo Ngày | API & Storage, Web Dashboard | Sprint 5 | **10** | CSLA-08-US-001 |
| `CSLA-09-US-001` | `CSLA-09` | API Thu thập chỉ số sức khỏe đường ống (Kafka Lag, Tốc độ tiếp nhận, DLQ & Đĩa ES <= 10s) | API & Storage | Sprint 5 | **12** | CSLA-03-US-002, CSLA-06-US-002 |
| `CSLA-09-US-002` | `CSLA-09` | Trang Giao diện Pipeline Observability trực quan thời gian thực bằng biểu đồ Recharts | Web Dashboard | Sprint 5 | **4** | CSLA-09-US-001 |
| `CSLA-09-US-003` | `CSLA-09` | Bộ Script Tự động Kiểm thử Chức năng (TC-F01..09), Đo đạc NFR (TC-NFR01..06) & Nghiệm thu Chương 5 | Infra & Testing, Stream & Worker, API & Storage | Sprint 6 | **28** | CSLA-02-US-002, CSLA-04-US-002, CSLA-07-US-002, CSLA-08-US-002, CSLA-09-US-002 |