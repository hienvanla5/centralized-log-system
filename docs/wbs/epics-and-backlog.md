# Danh mục Vai trò, Epics, Quy tắc Nghiệp vụ & Product Backlog (CSLA)

> Tài liệu tham chiếu chuẩn hóa 1:1 từ 4 sheets: `User Roles`, `Epics`, `Business Rules` và `Product Backlog` của file Excel kế hoạch triển khai Demo (Sinh viên thực hiện: **La Văn Hiến**).
> **Dành cho Coding Agent:** Đây là nguồn truy ngược gốc bắt buộc khi nhận bất kỳ `Task ID` nào (chuỗi `Task ID` → `Story ID` → `Epic` → `BR-*` → `Acceptance Criteria`).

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

| Mã Epic | Tên Epic | Mục tiêu nghiệp vụ | Ánh xạ Báo cáo | Điều kiện hoàn thành (DoD) | Ưu tiên |
| :---: | :--- | :--- | :--- | :--- | :---: |
| `CSLA-01` | **Kiến trúc Monorepo, Hạ tầng Docker Compose & Cụm đệm Kafka KRaft** | Thiết lập nền tảng Monorepo TypeScript thống nhất và đóng gói trọn bộ hạ tầng phân tán tinh gọn chạy ổn định trên máy cá nhân (~14 GB RAM). | FR-01, NFR-02, NFR-05; ADR-01, ADR-02; Mục 3.4.3, Bảng 3.8 | Toàn bộ container khởi chạy healthy; Kafka KRaft tạo đủ topic; tổng RAM cụm hạ tầng nằm trong ngưỡng 4.5–5.2 GB. | Bắt buộc |
| `CSLA-02` | **Thu thập Nhật ký Siêu nhẹ (Fluent Bit) & Công cụ Giả lập Tải (Log Generator)** | Thu thập log bất đồng bộ có đệm đĩa cục bộ chống mất dữ liệu và xây dựng công cụ sinh tải mô phỏng thực tế cụm 100–500 máy chủ nguồn. | FR-01, NFR-02, NFR-03, NFR-05; QAS-02; Mục 5.1, Phụ lục B | Ngắt mạng Kafka 30s rồi bật lại không mất log (TC-F01); log-generator đạt lưu lượng >= 100.000 events/phút ổn định. | Bắt buộc |
| `CSLA-03` | **Luồng Chuẩn hóa Đa định dạng, Ẩn danh PII & Hàng đợi lỗi DLQ (Cold Path Worker)** | Giải mã các nguồn log không đồng nhất về một JSON Schema chuẩn duy nhất, che giấu thông tin nhạy cảm và cô lập log hỏng cú pháp. | FR-02, NFR-05, NFR-06, NFR-08; QAS-02, QAS-05; Bảng 3.10, 3.14 | 100% mật khẩu/token/email/SĐT bị che thành *** (TC-F02); 100% log sai định dạng được giữ tại DLQ (TC-NFR05); tắt 1 worker rebalance <= 15s. | Bắt buộc |
| `CSLA-04` | **Luồng Cảnh báo Thời gian thực Hot Path, Khử trùng lặp Redis & Telegram/SMTP** | Phát hiện tức thời các sự cố nghiêm trọng (FATAL/CRITICAL) ngay trên bộ nhớ RAM và gửi cảnh báo khẩn mà không gây bão thông báo. | FR-03, FR-04, NFR-01, NFR-07; QAS-01; ADR-02, ADR-04; Hình 3.6 | Bắn 100 log FATAL trùng trong 10s chỉ gửi đúng 1 tin nhắn Telegram kèm Deep-link, độ trễ toàn trình <= 30s và incident_count tăng đúng 100 (TC-F03, TC-F04, TC-NFR01). | Bắt buộc |
| `CSLA-05` | **Kho Lưu trữ Phân tầng Elasticsearch 8.x & Quản lý Vòng đời Tự động (Auto-ILM)** | Lưu trữ log chuẩn hóa tốc độ cao tách rời hoàn toàn CSDL nghiệp vụ và tự động hóa chu trình nén lạnh, xóa dữ liệu quá hạn 30–90 ngày. | FR-05, NFR-03, NFR-04, NFR-07; QAS-03; ADR-03; Bảng 3.10, 3.11 | 0% truy vấn log chạm CSDL nghiệp vụ; chỉ mục pha Cold nén giảm >= 60% dung lượng và chính sách xóa > 90 ngày hoạt động tự động (TC-F05, TC-NFR06). | Bắt buộc |
| `CSLA-06` | **CSDL Quản trị PostgreSQL 16 (6 bảng), Xác thực JWT, Phân quyền RBAC & Nginx Proxy** | Quản lý toàn vẹn dữ liệu cấu hình/sự cố/báo cáo bằng ACID, bảo vệ truy cập theo 3 vai trò RBAC và điều tiết lưu lượng qua cổng Nginx. | FR-09, NFR-08; ADR-01; Bảng 3.9, Mục 5.1.2, Bảng PL.1 | Đăng nhập thành công cả 3 tài khoản mẫu; Manager gọi API tạo/sửa rule bị chặn HTTP 403; cập nhật rule không cần restart (TC-F09). | Bắt buộc |
| `CSLA-07` | **Tìm kiếm Nhật ký Toàn văn, Bộ đệm Redis Cache 30s & Giao diện Log Explorer** | Cung cấp công cụ tra cứu toàn văn tốc độ cao kèm biểu đồ mật độ thời gian và luồng điều tra sự cố siêu tốc từ cảnh báo. | FR-06, NFR-02, NFR-09; QAS-04; ADR-04; Hình 3.7, Bảng 3.12 | 50 yêu cầu tìm kiếm đồng thời đạt p95 <= 3s (TC-NFR04); nhấp từ Deep-link Telegram tới dòng log gốc và lọc trace_id trong <= 3 clicks (TC-F06). | Bắt buộc |
| `CSLA-08` | **Tổng hợp Báo cáo Vận hành Định kỳ theo Lô (Cold Path Batch Cron & Xuất PDF/Excel)** | Tự động quét và thống kê chất lượng vận hành hàng ngày vào khung giờ thấp điểm ban đêm trên kho Elasticsearch độc lập. | FR-07, NFR-02, NFR-03; QAS-04; Mục 3.4.4, Bảng 3.12, Bảng PL.1 | Xuất và tải thành công tệp báo cáo PDF & Excel chứa chỉ số SLA và Top 10 lỗi; xác nhận 0% truy vấn vào CSDL nghiệp vụ (TC-F07, TC-NFR03). | Quan trọng |
| `CSLA-09` | **Giám sát Sức khỏe Nội tại (Pipeline Observability) & Bộ Kiểm thử Tự động Chương 5** | Tự giám sát độ trễ, Queue Backlog, lỗi parse và dung lượng lưu trữ mỗi <= 10s, đồng thời tự động hóa phép đo kiểm chứng toàn bộ Chương 5. | FR-08, NFR-06; QAS-05; Chương 5 (Bảng 5.1, Bảng 5.2), Phụ lục D | Dashboard Observability cập nhật <= 10s (TC-F08); toàn bộ 15 kịch bản TC-F01..09 & TC-NFR01..06 đạt PASS và có đủ báo cáo số đo + ảnh chụp minh chứng. | Bắt buộc |

---

## 3. Quy tắc Kiến trúc & Nghiệp vụ Sống còn (`BR-01` → `BR-12`)

| Mã quy tắc | Tên quy tắc | Mô tả đầy đủ | Kết quả bắt buộc đạt được (Then) | Cơ chế bảo vệ (Guard / Else) | User Stories liên quan |
| :---: | :--- | :--- | :--- | :--- | :--- |
| `BR-01` | **[Ràng buộc sống còn] Cô lập tuyệt đối CSDL nghiệp vụ & Giới hạn tài nguyên Agent** | Hệ thống phân tích log CSLA phải tách biệt hoàn toàn vật lý và logic khỏi CSDL giao dịch nghiệp vụ của doanh nghiệp; Log Agent trên máy chủ nguồn phải siêu nhẹ và đẩy bất đồng bộ. | 0% kết nối hoặc câu lệnh truy vấn phân tích log chạm vào CSDL nghiệp vụ; container Fluent Bit luôn giữ CPU <= 3% và RAM <= 150 MB. | Từ chối mọi thiết kế đọc/ghi log chung trên Operational DB; giới hạn cứng mem_limit: 150m trên Docker Compose. | CSLA-01-US-002, CSLA-02-US-001, CSLA-05-US-001, CSLA-08-US-001 |
| `BR-02` | **[ADR-01 & ADR-02] Phân tách độc lập luồng Hot Path (<= 30s) và Cold Path qua Kafka** | Mọi sự kiện nhật ký đi vào Apache Kafka topic raw-logs được tiêu thụ song song bởi 2 Consumer Group hoàn toàn độc lập: alert-service (Hot Path) và log-worker-service (Cold Path). | alert-service xử lý ngay trên RAM để phát cảnh báo <= 30s mà không phải chờ log-worker-service chuẩn hóa, ghi đĩa hay chạy báo cáo lô. | Không bao giờ gộp chung xử lý cảnh báo khẩn với tiến trình ghi lô/tổng hợp báo cáo gây nghẽn dây chuyền. | CSLA-01-US-001, CSLA-02-US-002, CSLA-04-US-001, CSLA-04-US-002 |
| `BR-03` | **[ADR-04] Khử trùng lặp cảnh báo nguyên tử trên Redis (TTL 60 giây)** | Khi phát hiện dòng log vi phạm quy tắc cảnh báo, alert-service phải kiểm tra khóa phân tán nguyên tử trên Redis bằng lệnh SET incident:{hash} 1 NX EX 60 trước khi gửi thông báo. | Lần đầu tiên (Redis trả OK): tạo Incident mới và gửi cảnh báo Telegram/Email ngay. Các lần trùng trong 60s: chỉ tăng incident_count trong PostgreSQL, không gửi thêm tin nhắn. | Ngăn chặn triệt để hiện tượng bão chuông thông báo (Alert Storm / Fatigue) và tránh chạm Rate Limit của Telegram Bot API. | CSLA-04-US-001, CSLA-07-US-003 |
| `BR-04` | **[Bảo mật NFR-08] Ẩn danh 100% thông tin nhạy cảm PII trước khi ghi đĩa** | Toàn bộ chuỗi log đi qua tầng chuẩn hóa của log-worker-service bắt buộc phải chạy qua bộ lọc Regex tuyến tính PiiMasker trước khi gọi Bulk API ghi xuống Elasticsearch. | Thay thế 100% giá trị nhạy cảm bằng chuỗi '***', đặt cờ raw_masked = true rồi mới lưu trữ vào chỉ mục Elasticsearch. | Tuyệt đối không ghi log thô chưa qua kiểm duyệt PII xuống đĩa cứng hoặc trả về trên giao diện tìm kiếm. | CSLA-03-US-001, CSLA-03-US-002 |
| `BR-05` | **[Chịu lỗi QAS-05] Cô lập 100% nhật ký sai định dạng vào Dead-Letter Queue (DLQ)** | Các bản ghi nhật ký bị hỏng cấu trúc hoặc không khớp bất kỳ bộ Parser nào không được làm dừng tiến trình Worker và không được vứt bỏ âm thầm. | Bắt ngoại lệ an toàn, đóng gói dòng log gốc kèm lý do lỗi đẩy sang topic dead-letter-queue và tăng biến đếm lỗi parse trên trang Observability. | 0% bản ghi lỗi bị mất trắng; đường ống chính tiếp tục xử lý mượt mà các bản ghi hợp lệ tiếp theo. | CSLA-03-US-002, CSLA-09-US-001, CSLA-09-US-003 |
| `BR-06` | **[Bảo mật RBAC] Kiểm soát truy cập theo 3 vai trò & Nhật ký kiểm toán (Audit Log)** | Mọi API nội bộ (trừ /auth/login) phải xác thực chữ ký Bearer JWT và đối chiếu quyền hạn của 3 vai trò: Admin, SRE/Developer và Manager theo đúng Bảng PL.1. | Token hợp lệ & đúng vai trò -> cho phép thực thi (và ghi audit_logs nếu là thao tác thay đổi cấu hình). | Thiếu/hết hạn token -> trả HTTP 401 Unauthorized; sai vai trò (như Manager gọi tạo rule hoặc tìm kiếm log thô) -> trả HTTP 403 Forbidden. | CSLA-06-US-001, CSLA-06-US-002 |
| `BR-07` | **[ADR-04 & Nginx] Bộ đệm kết quả tìm kiếm Redis (TTL 30s) & Giới hạn tần suất truy cập** | Các truy vấn tìm kiếm log lặp lại cùng bộ tham số trong vòng 30 giây được phục vụ trực tiếp từ Redis Cache; cổng Nginx kiểm soát tần suất request từ client. | Cache Hit: trả kết quả JSON trong vài mili-giây từ Redis. Cache Miss: truy vấn Elasticsearch Query DSL + Histogram rồi lưu SETEX 30s. | Nếu một IP gửi request vượt ngưỡng bảo vệ bất thường của Nginx -> từ chối sớm với mã HTTP 429 Too Many Requests. | CSLA-06-US-003, CSLA-07-US-001 |
| `BR-08` | **[ADR-03] Quản lý vòng đời dữ liệu tự động 4 tầng qua Elasticsearch ILM (30–90 ngày)** | Dữ liệu nhật ký lưu theo chỉ mục ngày (logs-YYYY.MM.DD) phải gắn chính sách tự động chuyển pha theo tuổi dữ liệu để tối ưu hiệu năng tìm kiếm và chi phí lưu trữ. | 1–7 ngày: tầng Hot (tìm kiếm <= 3s); 8–30 ngày: tầng Warm (readonly, forcemerge); 31–90 ngày: tầng Cold (nén best_compression giảm >= 60%); > 90 ngày: tự động xóa vĩnh viễn. | Ngăn chặn nguy cơ đầy ổ cứng làm ngừng trệ đường ống tiếp nhận log. | CSLA-05-US-002, CSLA-09-US-003 |
| `BR-09` | **[Cold Path Batch] Lập lịch tổng hợp báo cáo ngày độc lập lúc 01:00 AM hoàn tất trước 07:00 AM** | Tác vụ tổng hợp báo cáo vận hành hàng ngày chạy tự động vào khung giờ thấp điểm ban đêm trên kho Elasticsearch độc lập để xuất tệp PDF/Excel. | Thực thi truy vấn thống kê trên chỉ mục ngày hôm trước, tính SLA %, tỷ lệ lỗi, Top 10 mã lỗi, lưu file PDF/Excel và sẵn sàng trước 07:00 sáng. | Không gây tranh chấp tài nguyên làm trễ luồng cảnh báo nhanh Hot Path (vẫn giữ <= 30s). | CSLA-08-US-001, CSLA-08-US-002 |
| `BR-10` | **[NFR-06] Tự giám sát sức khỏe đường ống (Pipeline Self-Observability <= 10 giây)** | Hệ thống giám sát phải tự quan sát được trạng thái vận hành bên trong của chính nó mà không bị 'mù' khi lưu lượng tăng đột biến. | api-service thu thập và làm mới Queue Backlog (Consumer Lag), tốc độ tiếp nhận, tỷ lệ lỗi parse/DLQ và % ổ cứng Elasticsearch mỗi <= 10 giây; phát cảnh báo nội bộ khi đĩa >= 80%. | Giúp kỹ sư SRE phát hiện sớm hiện tượng lệch tải hoặc thay đổi định dạng log nguồn trong <= 60 giây. | CSLA-09-US-001, CSLA-09-US-002 |
| `BR-11` | **[NFR-07] Cập nhật nóng quy tắc cảnh báo động (0 giây Downtime)** | Mọi thao tác thêm mới, chỉnh sửa ngưỡng hoặc bật/tắt quy tắc cảnh báo từ giao diện quản trị phải được đồng bộ tức thời sang bộ nhớ RAM của alert-service. | api-service ghi DB, lưu audit_logs và phát tín hiệu Redis Pub/Sub để alert-service nạp lại bộ rule trên RAM ngay lập tức với 0s downtime. | Không yêu cầu khởi động lại container alert-service làm gián đoạn luồng canh gác sự cố. | CSLA-04-US-003 |
| `BR-12` | **[Usability NFR-09] Truy vết dòng log gốc gây sự cố trong <= 3 thao tác click chuột** | Thiết kế liên kết giữa tin nhắn cảnh báo khẩn và giao diện Web Dashboard phải rút ngắn tối đa số bước thao tác của kỹ sư trực ca. | (Click 1) Nhấp Deep-link mở Log Explorer đã lọc sẵn host/service/thời gian -> (Click 2) Nhấp dòng log bung xem payload & Stack Trace -> (Click 3) Nhấp 'Filter by trace_id' xem toàn chuỗi giao dịch. | Loại bỏ việc phải gõ lại bộ lọc thủ công qua nhiều màn hình phức tạp. | CSLA-04-US-002, CSLA-07-US-002 |

---

## 4. Tổng hợp Product Backlog (22 User Stories — Tổng 200 Story Points)

| Mã Story | Epic | Tên User Story | Phân hệ | Quy tắc (BR) | Sprint | SP | Phụ thuộc |
| :---: | :---: | :--- | :--- | :--- | :---: | :-: | :--- |
| `CSLA-01-US-001` | `CSLA-01` | Chuẩn hóa đặc tả kỹ thuật bản Demo & Khởi tạo cấu trúc Monorepo + Shared DTOs | Infra & Testing, Stream & Worker, API & Storage | ADR-01, BR-02 | Sprint 2 | **11** | Không |
| `CSLA-01-US-002` | `CSLA-01` | Đóng gói cụm hạ tầng Docker Compose giới hạn RAM (~5 GB) & Apache Kafka KRaft | Infra & Testing | ADR-01, ADR-02, BR-01 | Sprint 2 | **9** | CSLA-01-US-001 |
| `CSLA-02-US-001` | `CSLA-02` | Cấu hình Log Agent Fluent Bit siêu nhẹ kèm bộ đệm đĩa cục bộ chống mất log | Infra & Testing | BR-01 | Sprint 2 | **3** | CSLA-01-US-002 |
| `CSLA-02-US-002` | `CSLA-02` | Xây dựng công cụ giả lập sinh tải bão log 100.000 sự kiện/phút & các cờ kịch bản lỗi | Infra & Testing | ADR-02, BR-02 | Sprint 3 | **8** | CSLA-01-US-002 |
| `CSLA-03-US-001` | `CSLA-03` | Xây dựng bộ lọc Regex tuyến tính che giấu 100% dữ liệu nhạy cảm PII trước khi ghi đĩa | Stream & Worker | BR-04 | Sprint 2 | **3** | CSLA-01-US-001 |
| `CSLA-03-US-002` | `CSLA-03` | Phân tích cú pháp đa định dạng (Factory/Strategy) & Cô lập 100% log hỏng sang DLQ | Stream & Worker | BR-04, BR-05 | Sprint 3 | **12** | CSLA-03-US-001 |
| `CSLA-04-US-001` | `CSLA-04` | Đối khớp quy tắc lỗi nghiêm trọng trên RAM (Hot Path) & Khử trùng lặp nguyên tử Redis 60s | Stream & Worker | ADR-02, ADR-04, BR-02, BR-03 | Sprint 3 | **16** | CSLA-06-US-001 |
| `CSLA-04-US-002` | `CSLA-04` | Chuyển phát cảnh báo tức thời qua Telegram Bot thật (kèm Deep-link) và Email SMTP | Stream & Worker | BR-02, BR-12 | Sprint 3 | **10** | CSLA-04-US-001 |
| `CSLA-04-US-003` | `CSLA-04` | Cập nhật nóng quy tắc cảnh báo động (Hot-Reload 0s Downtime) qua Redis Pub/Sub | Stream & Worker, API & Storage | BR-11 | Sprint 5 | **10** | CSLA-04-US-001, CSLA-06-US-002 |
| `CSLA-05-US-001` | `CSLA-05` | Ghi lô tốc độ cao (Bulk Indexing) dữ liệu log chuẩn hóa vào Elasticsearch theo ngày | Stream & Worker | ADR-03, BR-01 | Sprint 3 | **4** | CSLA-03-US-002 |
| `CSLA-05-US-002` | `CSLA-05` | Thiết lập chính sách Elasticsearch ILM 4 tầng (Hot/Warm/Cold nén >= 60%/Delete > 90 ngày) | Infra & Testing, API & Storage | ADR-03, BR-08 | Sprint 2 | **6** | CSLA-01-US-002 |
| `CSLA-06-US-001` | `CSLA-06` | Triển khai CSDL quản trị PostgreSQL 16 gồm 6 bảng chuẩn Prisma & Seed 3 tài khoản mẫu | API & Storage | BR-06 | Sprint 2 | **6** | CSLA-01-US-002 |
| `CSLA-06-US-002` | `CSLA-06` | Xác thực Stateless JWT, Phân quyền RBAC 3 vai trò & Ghi vết Nhật ký Kiểm toán (Audit Log) | API & Storage, Web Dashboard | BR-06 | Sprint 4 | **14** | CSLA-06-US-001 |
| `CSLA-06-US-003` | `CSLA-06` | Định tuyến cổng giao tiếp duy nhất qua Nginx Reverse Proxy (:3000) & Rate Limiting | Infra & Testing | BR-07 | Sprint 5 | **5** | CSLA-06-US-002 |
| `CSLA-07-US-001` | `CSLA-07` | API Tìm kiếm Log toàn văn đa chiều kết hợp Histogram & Bộ đệm Redis Cache TTL 30s | API & Storage | ADR-03, ADR-04, BR-07 | Sprint 4 | **7** | CSLA-05-US-001, CSLA-06-US-002 |
| `CSLA-07-US-002` | `CSLA-07` | Giao diện Log Explorer trực quan, Biểu đồ Histogram & Điều tra từ Deep-link <= 3 clicks | Web Dashboard | BR-12 | Sprint 4 | **12** | CSLA-07-US-001 |
| `CSLA-07-US-003` | `CSLA-07` | Quản lý Hồ sơ Sự cố đã khử trùng lặp (Incidents API & Giao diện theo dõi sự cố) | API & Storage, Web Dashboard | BR-03 | Sprint 4 | **6** | CSLA-04-US-001, CSLA-06-US-002 |
| `CSLA-08-US-001` | `CSLA-08` | Tiến trình Cron Job 01:00 AM tổng hợp thống kê ngày độc lập trên kho Elasticsearch | API & Storage | ADR-03, BR-01, BR-09 | Sprint 5 | **4** | CSLA-05-US-001, CSLA-06-US-001 |
| `CSLA-08-US-002` | `CSLA-08` | Kết xuất tệp Báo cáo Vận hành định dạng PDF / Excel & Giao diện Báo cáo Ngày | API & Storage, Web Dashboard | BR-09 | Sprint 5 | **10** | CSLA-08-US-001 |
| `CSLA-09-US-001` | `CSLA-09` | API Thu thập chỉ số sức khỏe đường ống (Kafka Lag, Tốc độ tiếp nhận, DLQ & Đĩa ES <= 10s) | API & Storage | BR-10 | Sprint 5 | **12** | CSLA-03-US-002, CSLA-06-US-002 |
| `CSLA-09-US-002` | `CSLA-09` | Trang Giao diện Pipeline Observability trực quan thời gian thực bằng biểu đồ Recharts | Web Dashboard | BR-10 | Sprint 5 | **4** | CSLA-09-US-001 |
| `CSLA-09-US-003` | `CSLA-09` | Bộ Script Tự động Kiểm thử Chức năng (TC-F01..09), Đo đạc NFR (TC-NFR01..06) & Nghiệm thu Chương 5 | Infra & Testing, Stream & Worker, API & Storage | BR-01, BR-02, BR-03, BR-04, BR-05, BR-08, BR-10 | Sprint 6 | **28** | CSLA-02-US-002, CSLA-04-US-002, CSLA-07-US-002, CSLA-08-US-002, CSLA-09-US-002 |

---

## 5. Đặc tả Chi tiết Từng User Story Gốc (Truy ngược từ `Task ID`)

### `CSLA-01-US-001` — Chuẩn hóa đặc tả kỹ thuật bản Demo & Khởi tạo cấu trúc Monorepo + Shared DTOs
- **Epic gốc:** `CSLA-01` — Kiến trúc Monorepo, Hạ tầng Docker Compose & Cụm đệm Kafka KRaft
- **Vai trò (Role):** Developer / QA | **Phân hệ:** Infra & Testing, Stream & Worker, API & Storage | **Giai đoạn:** `Sprint 2` | **Ưu tiên:** `Bắt buộc` | **Story Point:** `11`
- **User Story:** Là Developer / QA (Sinh viên thực hiện), tôi muốn thống nhất đặc tả kiến trúc bản Demo và thiết lập kho mã nguồn Monorepo TypeScript kèm gói shared/dtos dùng chung để phát triển đồng bộ toàn hệ thống không lệch kiểu dữ liệu.
- **Giá trị nghiệp vụ (Business Value):** Loại bỏ xung đột hợp đồng giao tiếp giữa 3 dịch vụ NestJS, công cụ sinh tải và giao diện React.
- **Mô tả chi tiết (Description):** Tổng hợp đặc tả từ Báo cáo, tạo npm workspaces gốc, tsconfig.base.json và định nghĩa NormalizedLogDocument (9 trường Bảng 3.10) cùng Kafka event contracts.
- **Điều kiện bắt đầu (Precondition):** Đã hoàn thành tài liệu Báo cáo KTVTKPM.docx.
- **Kết quả sau hoàn thành (Postcondition):** Monorepo biên dịch TypeScript thông suốt và chia sẻ trực tiếp gói @csla/shared.
- **Quy tắc liên quan (Business Rules):** `ADR-01`, `BR-02`
- **Ánh xạ Báo cáo (FR / NFR / QAS):** Mục 3.2.1, Mục 3.4.3, Bảng 3.10
- **Phụ thuộc Story (Dependency):** Không
- **Các Task triển khai trực thuộc:** `INF-002`, `STR-001`, `API-001`, `API-002`
- **Ghi chú:** Bao gồm phần đặc tả kiến trúc đã chốt ở Sprint 1

### `CSLA-01-US-002` — Đóng gói cụm hạ tầng Docker Compose giới hạn RAM (~5 GB) & Apache Kafka KRaft
- **Epic gốc:** `CSLA-01` — Kiến trúc Monorepo, Hạ tầng Docker Compose & Cụm đệm Kafka KRaft
- **Vai trò (Role):** Developer / QA | **Phân hệ:** Infra & Testing | **Giai đoạn:** `Sprint 2` | **Ưu tiên:** `Bắt buộc` | **Story Point:** `9`
- **User Story:** Là Developer / QA (La Văn Hiến), tôi muốn đóng gói Kafka chế độ KRaft, Elasticsearch 8.x, PostgreSQL 16 và Redis 7 trong docker-compose.yml có giới hạn RAM chặt chẽ để toàn bộ hệ thống chạy mượt trên máy cá nhân 14 GB RAM.
- **Giá trị nghiệp vụ (Business Value):** Khởi chạy toàn bộ cụm hạ tầng bằng 1 lệnh duy nhất mà không gây treo máy hay tràn RAM.
- **Mô tả chi tiết (Description):** Thiết lập docker-compose.yml kèm healthcheck, mem_limit từng container, Kafka 3.7 KRaft dual-listener (9092/29092) tự tạo topic raw-logs (3 partitions) & dead-letter-queue.
- **Điều kiện bắt đầu (Precondition):** Máy cài sẵn Docker Engine v24+ và Docker Compose v2+.
- **Kết quả sau hoàn thành (Postcondition):** Các container hạ tầng lên trạng thái healthy, tổng RAM tiêu thụ ~4.5–5.2 GB.
- **Quy tắc liên quan (Business Rules):** `ADR-01`, `ADR-02`, `BR-01`
- **Ánh xạ Báo cáo (FR / NFR / QAS):** FR-01, NFR-05; Bảng 3.8, Phụ lục B
- **Phụ thuộc Story (Dependency):** CSLA-01-US-001
- **Các Task triển khai trực thuộc:** `INF-003`, `INF-004`, `INF-005`
- **Ghi chú:** Trọng tâm hạ tầng Chương 5 của La Văn Hiến

### `CSLA-02-US-001` — Cấu hình Log Agent Fluent Bit siêu nhẹ kèm bộ đệm đĩa cục bộ chống mất log
- **Epic gốc:** `CSLA-02` — Thu thập Nhật ký Siêu nhẹ (Fluent Bit) & Công cụ Giả lập Tải (Log Generator)
- **Vai trò (Role):** Log Source & Agent | **Phân hệ:** Infra & Testing | **Giai đoạn:** `Sprint 2` | **Ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **User Story:** Là Kỹ sư SRE, tôi muốn Fluent Bit thu thập file log bất đồng bộ với giới hạn CPU <= 3%, RAM <= 150 MB và bộ đệm đĩa <= 500 MB để máy chủ nguồn không bị ảnh hưởng hiệu năng và không mất log khi mạng đứt tạm thời.
- **Giá trị nghiệp vụ (Business Value):** Bảo vệ tuyệt đối tài nguyên máy chủ nghiệp vụ và đảm bảo Zero Data Loss khi gián đoạn kết nối Kafka.
- **Mô tả chi tiết (Description):** Viết fluent-bit.conf & parsers.conf đọc /var/log/csla/*.log, bật storage.type filesystem (500M), đẩy vào Kafka topic raw-logs và áp giới hạn tài nguyên container.
- **Điều kiện bắt đầu (Precondition):** Container Kafka KRaft đã sẵn sàng nhận kết nối ở cổng 9092.
- **Kết quả sau hoàn thành (Postcondition):** Fluent Bit đẩy log ổn định, giữ log trên đĩa khi dừng Kafka 30s và tự đẩy bù đủ 100% khi có mạng lại.
- **Quy tắc liên quan (Business Rules):** `BR-01`
- **Ánh xạ Báo cáo (FR / NFR / QAS):** FR-01, NFR-03, NFR-05; TC-F01, TC-NFR03
- **Phụ thuộc Story (Dependency):** CSLA-01-US-002
- **Các Task triển khai trực thuộc:** `INF-006`
- **Ghi chú:** Phục vụ trực tiếp kịch bản TC-F01 và TC-NFR03

### `CSLA-02-US-002` — Xây dựng công cụ giả lập sinh tải bão log 100.000 sự kiện/phút & các cờ kịch bản lỗi
- **Epic gốc:** `CSLA-02` — Thu thập Nhật ký Siêu nhẹ (Fluent Bit) & Công cụ Giả lập Tải (Log Generator)
- **Vai trò (Role):** Developer / QA | **Phân hệ:** Infra & Testing | **Giai đoạn:** `Sprint 3` | **Ưu tiên:** `Bắt buộc` | **Story Point:** `8`
- **User Story:** Là Developer / QA (La Văn Hiến), tôi muốn có công cụ CLI log-generator phát sinh đa dạng định dạng log ở tốc độ tới 100.000 sự kiện/phút kèm các chế độ burst FATAL, chứa PII và sai cú pháp để kiểm chứng toàn diện hệ thống.
- **Giá trị nghiệp vụ (Business Value):** Chủ động tái hiện chính xác hiện tượng bão log từ 100–500 máy chủ ngay trên máy cá nhân.
- **Mô tả chi tiết (Description):** Phát triển apps/log-generator (TypeScript) hỗ trợ --rate=100000, --fatal-burst=true (100 log trùng), --pii-sample=true, --malformed-rate=0.1 và --mode=file.
- **Điều kiện bắt đầu (Precondition):** Đã có cấu trúc Monorepo và Kafka topic raw-logs.
- **Kết quả sau hoàn thành (Postcondition):** Lệnh npm run log-generator chạy mượt, in thông lượng thực tế mỗi giây và kích hoạt chuẩn xác từng kịch bản test.
- **Quy tắc liên quan (Business Rules):** `ADR-02`, `BR-02`
- **Ánh xạ Báo cáo (FR / NFR / QAS):** FR-01, NFR-02, QAS-02; Mục 5.1.1, Phụ lục B
- **Phụ thuộc Story (Dependency):** CSLA-01-US-002
- **Các Task triển khai trực thuộc:** `INF-008`, `INF-009`, `INF-010`
- **Ghi chú:** Công cụ chủ lực của La Văn Hiến khi trình diễn Demo

### `CSLA-03-US-001` — Xây dựng bộ lọc Regex tuyến tính che giấu 100% dữ liệu nhạy cảm PII trước khi ghi đĩa
- **Epic gốc:** `CSLA-03` — Luồng Chuẩn hóa Đa định dạng, Ẩn danh PII & Hàng đợi lỗi DLQ (Cold Path Worker)
- **Vai trò (Role):** Admin | **Phân hệ:** Stream & Worker | **Giai đoạn:** `Sprint 2` | **Ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **User Story:** Là Quản trị viên an toàn thông tin, tôi muốn mọi dòng log chứa mật khẩu, JWT token, email hoặc số điện thoại đều được tự động thay thế bằng *** ngay tại tầng chuẩn hóa để phòng chống rò rỉ dữ liệu nhạy cảm.
- **Giá trị nghiệp vụ (Business Value):** Đảm bảo tuân thủ quy định bảo mật dữ liệu (NFR-08) mà không gây nghẽn CPU do Regex phức tạp (R4).
- **Mô tả chi tiết (Description):** Xây dựng PiiMasker trong shared/masking với các biểu thức Regex tối ưu và gắn cờ raw_masked = true cho tài liệu đầu ra.
- **Điều kiện bắt đầu (Precondition):** Đã thống nhất JSON Schema tài liệu log Bảng 3.10.
- **Kết quả sau hoàn thành (Postcondition):** 100% chuỗi nhạy cảm trong message/metadata bị ẩn thành *** trước khi gửi sang Elasticsearch.
- **Quy tắc liên quan (Business Rules):** `BR-04`
- **Ánh xạ Báo cáo (FR / NFR / QAS):** FR-02, NFR-08; R-05, TC-F02, TC-NFR06
- **Phụ thuộc Story (Dependency):** CSLA-01-US-001
- **Các Task triển khai trực thuộc:** `STR-013`
- **Ghi chú:** Dùng chung và kiểm thử độc lập dễ dàng

### `CSLA-03-US-002` — Phân tích cú pháp đa định dạng (Factory/Strategy) & Cô lập 100% log hỏng sang DLQ
- **Epic gốc:** `CSLA-03` — Luồng Chuẩn hóa Đa định dạng, Ẩn danh PII & Hàng đợi lỗi DLQ (Cold Path Worker)
- **Vai trò (Role):** SRE / Developer | **Phân hệ:** Stream & Worker | **Giai đoạn:** `Sprint 3` | **Ưu tiên:** `Bắt buộc` | **Story Point:** `12`
- **User Story:** Là Kỹ sư SRE, tôi muốn log-worker-service tự động bóc tách đúng các định dạng JSON, Nginx, Syslog, Multiline Stack-trace và chuyển riêng các dòng log sai định dạng vào dead-letter-queue để pipeline không bao giờ bị treo.
- **Giá trị nghiệp vụ (Business Value):** Chuẩn hóa dữ liệu đa nguồn về 1 lược đồ duy nhất và bảo toàn 100% log lỗi cú pháp phục vụ điều tra.
- **Mô tả chi tiết (Description):** Phát triển apps/log-worker-service với ParserFactory, 4 lớp Parser cụ thể, xử lý ngoại lệ đẩy vào Kafka topic dead-letter-queue và cấu hình Consumer Group failover <= 15s.
- **Điều kiện bắt đầu (Precondition):** Đã có Kafka topics raw-logs, dead-letter-queue và gói shared/masking.
- **Kết quả sau hoàn thành (Postcondition):** Log hợp lệ được chuẩn hóa sạch; log sai cú pháp vào thẳng DLQ (0% rơi rụng); tắt 1 worker tự cân bằng phân vùng <= 15s.
- **Quy tắc liên quan (Business Rules):** `BR-04`, `BR-05`
- **Ánh xạ Báo cáo (FR / NFR / QAS):** FR-02, NFR-05, NFR-06; QAS-02, QAS-05; TC-NFR02, TC-NFR05
- **Phụ thuộc Story (Dependency):** CSLA-03-US-001
- **Các Task triển khai trực thuộc:** `STR-012`, `STR-014`, `STR-015`, `STR-016`
- **Ghi chú:** Áp dụng rõ Factory Method & Strategy Pattern (Bảng 3.14)

### `CSLA-04-US-001` — Đối khớp quy tắc lỗi nghiêm trọng trên RAM (Hot Path) & Khử trùng lặp nguyên tử Redis 60s
- **Epic gốc:** `CSLA-04` — Luồng Cảnh báo Thời gian thực Hot Path, Khử trùng lặp Redis & Telegram/SMTP
- **Vai trò (Role):** SRE / Developer | **Phân hệ:** Stream & Worker | **Giai đoạn:** `Sprint 3` | **Ưu tiên:** `Bắt buộc` | **Story Point:** `16`
- **User Story:** Là Kỹ sư SRE trực ca, tôi muốn alert-service đọc trực tiếp luồng Kafka trên RAM để bắt ngay lỗi FATAL/CRITICAL và dùng khóa Redis TTL 60s gom nhóm các lỗi trùng lặp nhằm không bị ngập trong hàng trăm tin nhắn giống nhau.
- **Giá trị nghiệp vụ (Business Value):** Đạt tốc độ phát hiện sự cố sub-second trên luồng Hot Path đồng thời triệt tiêu bão thông báo.
- **Mô tả chi tiết (Description):** Xây dựng HotPathKafkaConsumer, RuleEngineService trên RAM và lệnh nguyên tử SET incident:{hash} 1 NX EX 60 kết hợp ghi nhận/tăng incident_count trên PostgreSQL.
- **Điều kiện bắt đầu (Precondition):** Kafka, Redis 7 và bảng alert_rules/incidents trên PostgreSQL đã sẵn sàng.
- **Kết quả sau hoàn thành (Postcondition):** Phát hiện chính xác 100% sự kiện khớp rule; 100 lỗi trùng trong 60s chỉ kích hoạt gửi thông báo 1 lần duy nhất.
- **Quy tắc liên quan (Business Rules):** `ADR-02`, `ADR-04`, `BR-02`, `BR-03`
- **Ánh xạ Báo cáo (FR / NFR / QAS):** FR-03, FR-04, NFR-01; QAS-01; Hình 3.6, TC-F03, TC-F04
- **Phụ thuộc Story (Dependency):** CSLA-06-US-001
- **Các Task triển khai trực thuộc:** `STR-002`, `STR-003`, `STR-004`, `STR-005`, `STR-006`
- **Ghi chú:** Đã hoàn tất đặc tả luồng Hot Path ở Sprint 1

### `CSLA-04-US-002` — Chuyển phát cảnh báo tức thời qua Telegram Bot thật (kèm Deep-link) và Email SMTP
- **Epic gốc:** `CSLA-04` — Luồng Cảnh báo Thời gian thực Hot Path, Khử trùng lặp Redis & Telegram/SMTP
- **Vai trò (Role):** SRE / Developer | **Phân hệ:** Stream & Worker | **Giai đoạn:** `Sprint 3` | **Ưu tiên:** `Bắt buộc` | **Story Point:** `10`
- **User Story:** Là Kỹ sư SRE, tôi muốn nhận tin nhắn cảnh báo lỗi nghiêm trọng trên Telegram (và Email dự phòng) trong vòng <= 30 giây kèm liên kết Deep-link mở thẳng tới bộ lọc log tương ứng trên Web Dashboard.
- **Giá trị nghiệp vụ (Business Value):** Rút ngắn tối đa thời gian phản ứng sự cố (MTTR) và kết nối liền mạch từ tin nhắn cảnh báo sang màn hình điều tra.
- **Mô tả chi tiết (Description):** Cài đặt INotificationChannel với TelegramChannel (gọi Telegram Bot API HTML message + Deep-link) và EmailChannel (Nodemailer SMTP).
- **Điều kiện bắt đầu (Precondition):** Đã có luồng phát hiện sự cố và cấu hình TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID trong .env.
- **Kết quả sau hoàn thành (Postcondition):** Tin nhắn cảnh báo đến Telegram trong <= 30s (thực tế vài giây) hiển thị rõ host, service, mã lỗi và link tra cứu.
- **Quy tắc liên quan (Business Rules):** `BR-02`, `BR-12`
- **Ánh xạ Báo cáo (FR / NFR / QAS):** FR-04, NFR-01, NFR-09; QAS-01; Hình 5.3, TC-NFR01
- **Phụ thuộc Story (Dependency):** CSLA-04-US-001
- **Các Task triển khai trực thuộc:** `STR-007`, `STR-008`, `STR-009`
- **Ghi chú:** Kênh minh chứng trực quan nhất khi báo cáo Demo

### `CSLA-04-US-003` — Cập nhật nóng quy tắc cảnh báo động (Hot-Reload 0s Downtime) qua Redis Pub/Sub
- **Epic gốc:** `CSLA-04` — Luồng Cảnh báo Thời gian thực Hot Path, Khử trùng lặp Redis & Telegram/SMTP
- **Vai trò (Role):** Admin | **Phân hệ:** Stream & Worker, API & Storage | **Giai đoạn:** `Sprint 5` | **Ưu tiên:** `Quan trọng` | **Story Point:** `10`
- **User Story:** Là Quản trị viên hệ thống, tôi muốn khi thêm mới hoặc đổi ngưỡng quy tắc cảnh báo trên giao diện quản trị thì alert-service áp dụng ngay trên RAM mà không cần khởi động lại bất kỳ container nào.
- **Giá trị nghiệp vụ (Business Value):** Đảm bảo tính liên tục 24/7 của hệ thống giám sát khi tinh chỉnh ngưỡng vận hành.
- **Mô tả chi tiết (Description):** Xây dựng API POST/PUT /api/v1/alert-rules bắn thông điệp qua kênh Redis Pub/Sub rules:updated để RuleEngineService tải lại danh sách rule trên RAM tức thì.
- **Điều kiện bắt đầu (Precondition):** alert-service và api-service đã kết nối chung Redis 7.
- **Kết quả sau hoàn thành (Postcondition):** Quy tắc mới có hiệu lực ngay lập tức (< 1 giây) với 0 giây downtime.
- **Quy tắc liên quan (Business Rules):** `BR-11`
- **Ánh xạ Báo cáo (FR / NFR / QAS):** FR-09, NFR-07; S9, TC-F09, TC-NFR06
- **Phụ thuộc Story (Dependency):** CSLA-04-US-001, CSLA-06-US-002
- **Các Task triển khai trực thuộc:** `STR-010`, `API-011`, `WEB-008`
- **Ghi chú:** Kiểm chứng tính dễ sửa đổi (Modifiability)

### `CSLA-05-US-001` — Ghi lô tốc độ cao (Bulk Indexing) dữ liệu log chuẩn hóa vào Elasticsearch theo ngày
- **Epic gốc:** `CSLA-05` — Kho Lưu trữ Phân tầng Elasticsearch 8.x & Quản lý Vòng đời Tự động (Auto-ILM)
- **Vai trò (Role):** Developer / QA | **Phân hệ:** Stream & Worker | **Giai đoạn:** `Sprint 3` | **Ưu tiên:** `Bắt buộc` | **Story Point:** `4`
- **User Story:** Là Kỹ sư hệ thống, tôi muốn log-worker-service gom các bản ghi log sạch thành từng lô đẩy qua Elasticsearch Bulk API vào chỉ mục logs-YYYY.MM.DD để tối ưu thông lượng I/O khi có bão log.
- **Giá trị nghiệp vụ (Business Value):** Đảm bảo tốc độ ghi bền vững ở mức 100.000 sự kiện/phút mà không làm quá tải kết nối HTTP của Elasticsearch.
- **Mô tả chi tiết (Description):** Xây dựng ElasticsearchBulkWriter với cơ chế flush theo kích thước lô (500 bản ghi) hoặc chu kỳ thời gian (1 giây) kèm retry an toàn.
- **Điều kiện bắt đầu (Precondition):** Container Elasticsearch 8.x và Index Template logs-* đã khởi tạo.
- **Kết quả sau hoàn thành (Postcondition):** Dữ liệu log sạch xuất hiện trên Elasticsearch sau 1–2 giây (Eventual Consistency) sẵn sàng cho tìm kiếm.
- **Quy tắc liên quan (Business Rules):** `ADR-03`, `BR-01`
- **Ánh xạ Báo cáo (FR / NFR / QAS):** FR-05, NFR-02, NFR-03; Bảng 3.6, Bảng 3.10
- **Phụ thuộc Story (Dependency):** CSLA-03-US-002
- **Các Task triển khai trực thuộc:** `STR-017`
- **Ghi chú:** Tách rời 100% khỏi CSDL nghiệp vụ

### `CSLA-05-US-002` — Thiết lập chính sách Elasticsearch ILM 4 tầng (Hot/Warm/Cold nén >= 60%/Delete > 90 ngày)
- **Epic gốc:** `CSLA-05` — Kho Lưu trữ Phân tầng Elasticsearch 8.x & Quản lý Vòng đời Tự động (Auto-ILM)
- **Vai trò (Role):** IT Manager | **Phân hệ:** Infra & Testing, API & Storage | **Giai đoạn:** `Sprint 2` | **Ưu tiên:** `Bắt buộc` | **Story Point:** `6`
- **User Story:** Là Quản lý CNTT, tôi muốn Elasticsearch tự động chuyển tầng dữ liệu theo tuổi log, nén chặt dữ liệu cũ bằng best_compression và xóa dữ liệu quá hạn 90 ngày để kiểm soát chi phí ổ cứng.
- **Giá trị nghiệp vụ (Business Value):** Tự động hóa hoàn toàn quản trị vòng đời dữ liệu lớn và giảm >= 60% dung lượng lưu trữ lạnh.
- **Mô tả chi tiết (Description):** Tạo script init-es-ilm.sh cấu hình policy csla-ilm-policy (Hot 1-7d, Warm 8-30d readonly/forcemerge, Cold 31-90d best_compression, Delete >90d) và API kiểm tra/mô phỏng ILM.
- **Điều kiện bắt đầu (Precondition):** Container Elasticsearch 8.x đang chạy ổn định.
- **Kết quả sau hoàn thành (Postcondition):** Policy ILM gắn tự động vào mọi chỉ mục logs-*; kiểm thử nén đạt tỷ lệ giảm dung lượng >= 60%.
- **Quy tắc liên quan (Business Rules):** `ADR-03`, `BR-08`
- **Ánh xạ Báo cáo (FR / NFR / QAS):** FR-05, NFR-04, NFR-07; QAS-03; Bảng 3.11, TC-F05, TC-NFR06
- **Phụ thuộc Story (Dependency):** CSLA-01-US-002
- **Các Task triển khai trực thuộc:** `INF-007`, `API-015`
- **Ghi chú:** Kết hợp script khởi tạo Sprint 2 & API mô phỏng Sprint 5

### `CSLA-06-US-001` — Triển khai CSDL quản trị PostgreSQL 16 gồm 6 bảng chuẩn Prisma & Seed 3 tài khoản mẫu
- **Epic gốc:** `CSLA-06` — CSDL Quản trị PostgreSQL 16 (6 bảng), Xác thực JWT, Phân quyền RBAC & Nginx Proxy
- **Vai trò (Role):** Admin | **Phân hệ:** API & Storage | **Giai đoạn:** `Sprint 2` | **Ưu tiên:** `Bắt buộc` | **Story Point:** `6`
- **User Story:** Là Quản trị viên hệ thống, tôi muốn khởi tạo đầy đủ 6 bảng quản trị trên PostgreSQL 16 cùng dữ liệu seed cho 3 vai trò RBAC và quy tắc cảnh báo mẫu để hệ thống vận hành ngay sau khi bật Docker.
- **Giá trị nghiệp vụ (Business Value):** Đảm bảo tính toàn vẹn giao dịch ACID cho dữ liệu tài khoản, quy tắc, sự cố, báo cáo và nhật ký kiểm toán.
- **Mô tả chi tiết (Description):** Viết schema.prisma cho 6 bảng (roles, users, alert_rules, incidents, daily_reports, audit_logs) và seed.ts tạo admin/engineer/manager đúng mật khẩu Mục 5.1.2.
- **Điều kiện bắt đầu (Precondition):** Container PostgreSQL 16 đã sẵn sàng.
- **Kết quả sau hoàn thành (Postcondition):** 6 bảng migrate sạch sẽ và có sẵn dữ liệu mẫu chuẩn xác để đăng nhập kiểm thử ngay.
- **Quy tắc liên quan (Business Rules):** `BR-06`
- **Ánh xạ Báo cáo (FR / NFR / QAS):** FR-09, NFR-08; Bảng 3.9, Mục 5.1.2
- **Phụ thuộc Story (Dependency):** CSLA-01-US-002
- **Các Task triển khai trực thuộc:** `API-003`, `API-004`
- **Ghi chú:** Khớp tuyệt đối mật khẩu tại Mục 5.1.2 và Phụ lục B

### `CSLA-06-US-002` — Xác thực Stateless JWT, Phân quyền RBAC 3 vai trò & Ghi vết Nhật ký Kiểm toán (Audit Log)
- **Epic gốc:** `CSLA-06` — CSDL Quản trị PostgreSQL 16 (6 bảng), Xác thực JWT, Phân quyền RBAC & Nginx Proxy
- **Vai trò (Role):** Admin | **Phân hệ:** API & Storage, Web Dashboard | **Giai đoạn:** `Sprint 4` | **Ưu tiên:** `Bắt buộc` | **Story Point:** `14`
- **User Story:** Là Quản trị viên hệ thống, tôi muốn mọi yêu cầu tới api-service đều được xác thực JWT, kiểm tra quyền hạn theo đúng 3 vai trò RBAC và ghi lại audit_logs cho các thao tác quản trị.
- **Giá trị nghiệp vụ (Business Value):** Chặn triệt để truy cập trái phép (HTTP 401/403) và minh bạch hóa trách nhiệm thao tác cấu hình.
- **Mô tả chi tiết (Description):** Xây dựng POST /api/v1/auth/login, JwtAuthGuard, RolesGuard, AuditService tại api-service và màn hình Login + Route Guard tại web-dashboard.
- **Điều kiện bắt đầu (Precondition):** Đã có bảng users, roles, audit_logs cùng dữ liệu seed.
- **Kết quả sau hoàn thành (Postcondition):** Đăng nhập cấp token chuẩn; tài khoản Manager/Engineer bị từ chối HTTP 403 khi gọi API vượt quyền.
- **Quy tắc liên quan (Business Rules):** `BR-06`
- **Ánh xạ Báo cáo (FR / NFR / QAS):** FR-09, NFR-08; Bảng PL.1, TC-F09
- **Phụ thuộc Story (Dependency):** CSLA-06-US-001
- **Các Task triển khai trực thuộc:** `API-005`, `API-006`, `API-007`, `WEB-003`
- **Ghi chú:** Kiểm chứng trực tiếp tại kịch bản TC-F09

### `CSLA-06-US-003` — Định tuyến cổng giao tiếp duy nhất qua Nginx Reverse Proxy (:3000) & Rate Limiting
- **Epic gốc:** `CSLA-06` — CSDL Quản trị PostgreSQL 16 (6 bảng), Xác thực JWT, Phân quyền RBAC & Nginx Proxy
- **Vai trò (Role):** Developer / QA | **Phân hệ:** Infra & Testing | **Giai đoạn:** `Sprint 5` | **Ưu tiên:** `Bắt buộc` | **Story Point:** `5`
- **User Story:** Là Kỹ sư hạ tầng, tôi muốn đặt Nginx làm cổng giao tiếp duy nhất ở cổng 3000 để phục vụ Web Dashboard, chuyển tiếp /api/v1/* vào api-service và giới hạn tần suất chống lạm dụng API.
- **Giá trị nghiệp vụ (Business Value):** Che giấu cấu trúc mạng nội bộ các container backend và bảo vệ tầng API trước các đợt truy vấn dồn dập.
- **Mô tả chi tiết (Description):** Cấu hình infra/nginx/nginx.conf với limit_req_zone hợp lý và hoàn thiện Dockerfiles multi-stage cho toàn bộ ứng dụng.
- **Điều kiện bắt đầu (Precondition):** api-service và web-dashboard đã chạy ổn định.
- **Kết quả sau hoàn thành (Postcondition):** Người dùng truy cập thống nhất qua http://localhost:3000 đúng hướng dẫn Phụ lục B.
- **Quy tắc liên quan (Business Rules):** `BR-07`
- **Ánh xạ Báo cáo (FR / NFR / QAS):** NFR-08; Bảng 3.5, Bảng 3.6, Phụ lục B
- **Phụ thuộc Story (Dependency):** CSLA-06-US-002
- **Các Task triển khai trực thuộc:** `INF-011`, `INF-012`
- **Ghi chú:** Đảm bảo 50 concurrent users của TC-NFR04 không bị chặn nhầm

### `CSLA-07-US-001` — API Tìm kiếm Log toàn văn đa chiều kết hợp Histogram & Bộ đệm Redis Cache TTL 30s
- **Epic gốc:** `CSLA-07` — Tìm kiếm Nhật ký Toàn văn, Bộ đệm Redis Cache 30s & Giao diện Log Explorer
- **Vai trò (Role):** SRE / Developer | **Phân hệ:** API & Storage | **Giai đoạn:** `Sprint 4` | **Ưu tiên:** `Bắt buộc` | **Story Point:** `7`
- **User Story:** Là Kỹ sư SRE, tôi muốn tìm kiếm log theo từ khóa, máy chủ, dịch vụ, mức lỗi, trace_id và khoảng thời gian với tốc độ phản hồi <= 3 giây ngay cả khi có 50 kỹ sư cùng tra cứu đồng thời.
- **Giá trị nghiệp vụ (Business Value):** Giảm tải cho cụm Elasticsearch khi nhiều người cùng điều tra một sự cố nóng nhờ Redis Cache 30s.
- **Mô tả chi tiết (Description):** Phát triển POST /api/v1/logs/search kiểm tra Redis GET/SETEX search:{hash} 30s và truy vấn Elasticsearch Query DSL kèm date_histogram aggregation.
- **Điều kiện bắt đầu (Precondition):** Elasticsearch đã có dữ liệu log chuẩn hóa và Redis 7 đang hoạt động.
- **Kết quả sau hoàn thành (Postcondition):** API trả danh sách log + dữ liệu biểu đồ Histogram chuẩn xác với thời gian phản hồi p95 <= 3 giây.
- **Quy tắc liên quan (Business Rules):** `ADR-03`, `ADR-04`, `BR-07`
- **Ánh xạ Báo cáo (FR / NFR / QAS):** FR-06, NFR-02; QAS-04; Hình 3.7, Bảng PL.1, TC-F06, TC-NFR04
- **Phụ thuộc Story (Dependency):** CSLA-05-US-001, CSLA-06-US-002
- **Các Task triển khai trực thuộc:** `API-008`, `API-009`
- **Ghi chú:** Khớp hoàn toàn Sequence Diagram Hình 3.7 trong Báo cáo

### `CSLA-07-US-002` — Giao diện Log Explorer trực quan, Biểu đồ Histogram & Điều tra từ Deep-link <= 3 clicks
- **Epic gốc:** `CSLA-07` — Tìm kiếm Nhật ký Toàn văn, Bộ đệm Redis Cache 30s & Giao diện Log Explorer
- **Vai trò (Role):** SRE / Developer | **Phân hệ:** Web Dashboard | **Giai đoạn:** `Sprint 4` | **Ưu tiên:** `Bắt buộc` | **Story Point:** `12`
- **User Story:** Là Kỹ sư SRE, tôi muốn nhấp vào liên kết trong cảnh báo Telegram để mở ngay trang Log Explorer đã lọc sẵn ngữ cảnh lỗi, xem Stack Trace và bấm truy vết theo trace_id chỉ trong <= 3 thao tác click.
- **Giá trị nghiệp vụ (Business Value):** Tối ưu trải nghiệm điều tra sự cố khẩn cấp, đáp ứng tiêu chuẩn Usability NFR-09.
- **Mô tả chi tiết (Description):** Xây dựng khung Web React/Tailwind, trang Log Explorer (bộ lọc đa chiều, biểu đồ Recharts Histogram, dòng log mở rộng Stack Trace, nút Filter by trace_id & đọc query params Deep-link).
- **Điều kiện bắt đầu (Precondition):** API POST /api/v1/logs/search đã sẵn sàng.
- **Kết quả sau hoàn thành (Postcondition):** Luồng điều tra từ Telegram -> mở dòng log -> lọc trace_id hoàn tất mượt mà trong <= 3 clicks.
- **Quy tắc liên quan (Business Rules):** `BR-12`
- **Ánh xạ Báo cáo (FR / NFR / QAS):** FR-06, NFR-09; Mục 3.6.2, Bảng 3.12, Hình 5.2, TC-NFR04
- **Phụ thuộc Story (Dependency):** CSLA-07-US-001
- **Các Task triển khai trực thuộc:** `WEB-001`, `WEB-002`, `WEB-004`, `WEB-005`
- **Ghi chú:** Đã hoàn tất thiết kế UI/luồng tương tác ở Sprint 1; dùng chụp Hình 5.2

### `CSLA-07-US-003` — Quản lý Hồ sơ Sự cố đã khử trùng lặp (Incidents API & Giao diện theo dõi sự cố)
- **Epic gốc:** `CSLA-07` — Tìm kiếm Nhật ký Toàn văn, Bộ đệm Redis Cache 30s & Giao diện Log Explorer
- **Vai trò (Role):** SRE / Developer | **Phân hệ:** API & Storage, Web Dashboard | **Giai đoạn:** `Sprint 4` | **Ưu tiên:** `Bắt buộc` | **Story Point:** `6`
- **User Story:** Là Kỹ sư SRE, tôi muốn xem bảng tổng hợp các sự cố đã kích hoạt cảnh báo kèm số lượng log trùng lặp đã được gom nhóm (incident_count) và cập nhật trạng thái xử lý sự cố.
- **Giá trị nghiệp vụ (Business Value):** Giúp đội trực ca nắm rõ quy mô đợt lỗi (ví dụ 100 lỗi trùng gom thành 1 sự cố) và tránh xử lý chồng chéo.
- **Mô tả chi tiết (Description):** Xây dựng API GET /api/v1/incidents, PATCH cập nhật trạng thái và màn hình Incidents trên Web Dashboard có nút nhảy nhanh sang Log Explorer.
- **Điều kiện bắt đầu (Precondition):** alert-service đã ghi nhận các bản ghi sự cố vào bảng incidents.
- **Kết quả sau hoàn thành (Postcondition):** Danh sách sự cố hiển thị rõ mã lỗi, host, service, incident_count, thời điểm phát sinh và trạng thái.
- **Quy tắc liên quan (Business Rules):** `BR-03`
- **Ánh xạ Báo cáo (FR / NFR / QAS):** FR-03, FR-04; Bảng 3.9, Bảng 3.12, Bảng PL.1
- **Phụ thuộc Story (Dependency):** CSLA-04-US-001, CSLA-06-US-002
- **Các Task triển khai trực thuộc:** `API-010`, `WEB-006`
- **Ghi chú:** Minh chứng trực quan hiệu quả khử trùng lặp trên Web UI

### `CSLA-08-US-001` — Tiến trình Cron Job 01:00 AM tổng hợp thống kê ngày độc lập trên kho Elasticsearch
- **Epic gốc:** `CSLA-08` — Tổng hợp Báo cáo Vận hành Định kỳ theo Lô (Cold Path Batch Cron & Xuất PDF/Excel)
- **Vai trò (Role):** IT Manager | **Phân hệ:** API & Storage | **Giai đoạn:** `Sprint 5` | **Ưu tiên:** `Quan trọng` | **Story Point:** `4`
- **User Story:** Là Quản lý CNTT, tôi muốn hệ thống tự động chạy tác vụ tổng hợp vào 01:00 sáng hàng ngày chỉ đọc trên kho Elasticsearch để tính tổng lượng log, tỷ lệ lỗi, SLA % và Top 10 mã lỗi mà không chạm tới CSDL nghiệp vụ.
- **Giá trị nghiệp vụ (Business Value):** Tự động hóa 100% báo cáo chất lượng vận hành ban đêm và bảo toàn tuyệt đối hiệu năng hệ thống kinh doanh.
- **Mô tả chi tiết (Description):** Xây dựng BatchReportCronService dùng @nestjs/schedule chạy lúc 01:00 AM (kèm endpoint kích hoạt ngay phục vụ Demo) thực thi Elasticsearch Aggregations.
- **Điều kiện bắt đầu (Precondition):** Kho Elasticsearch đã có dữ liệu nhật ký và bảng daily_reports đã migrate.
- **Kết quả sau hoàn thành (Postcondition):** Báo cáo tổng hợp chính xác các chỉ số SLA & Top lỗi với 0% truy vấn chạm vào CSDL nghiệp vụ.
- **Quy tắc liên quan (Business Rules):** `ADR-03`, `BR-01`, `BR-09`
- **Ánh xạ Báo cáo (FR / NFR / QAS):** FR-07, NFR-02, NFR-03; QAS-04; TC-F07, TC-NFR03
- **Phụ thuộc Story (Dependency):** CSLA-05-US-001, CSLA-06-US-001
- **Các Task triển khai trực thuộc:** `API-012`
- **Ghi chú:** Cho phép trigger on-demand khi thuyết trình Demo

### `CSLA-08-US-002` — Kết xuất tệp Báo cáo Vận hành định dạng PDF / Excel & Giao diện Báo cáo Ngày
- **Epic gốc:** `CSLA-08` — Tổng hợp Báo cáo Vận hành Định kỳ theo Lô (Cold Path Batch Cron & Xuất PDF/Excel)
- **Vai trò (Role):** IT Manager | **Phân hệ:** API & Storage, Web Dashboard | **Giai đoạn:** `Sprint 5` | **Ưu tiên:** `Quan trọng` | **Story Point:** `10`
- **User Story:** Là Quản lý CNTT, tôi muốn xem biểu đồ xu hướng vận hành trên màn hình Daily Reports và tải xuống tệp báo cáo hoàn chỉnh ở cả hai định dạng PDF và Excel trước 07:00 sáng.
- **Giá trị nghiệp vụ (Business Value):** Cung cấp tài liệu báo cáo chuẩn mực phục vụ họp giao ban vận hành và lưu trữ đối soát SLA.
- **Mô tả chi tiết (Description):** Hiện thực bộ sinh file PDF/Excel, API GET /api/v1/reports/daily & GET /api/v1/reports/:id/export cùng màn hình Daily Reports và màn hình Quản trị Rules/ILM trên Web Dashboard.
- **Điều kiện bắt đầu (Precondition):** BatchReportCronService đã tính toán xong dữ liệu tổng hợp.
- **Kết quả sau hoàn thành (Postcondition):** Người dùng xem được danh sách báo cáo và tải tệp PDF/Excel mở đọc chuẩn xác.
- **Quy tắc liên quan (Business Rules):** `BR-09`
- **Ánh xạ Báo cáo (FR / NFR / QAS):** FR-07, FR-09; Bảng 3.12, Bảng PL.1, Hình 5.4, TC-F07
- **Phụ thuộc Story (Dependency):** CSLA-08-US-001
- **Các Task triển khai trực thuộc:** `API-013`, `API-014`, `WEB-009`
- **Ghi chú:** Dùng để chụp minh chứng Hình 5.4 cho Chương 5

### `CSLA-09-US-001` — API Thu thập chỉ số sức khỏe đường ống (Kafka Lag, Tốc độ tiếp nhận, DLQ & Đĩa ES <= 10s)
- **Epic gốc:** `CSLA-09` — Giám sát Sức khỏe Nội tại (Pipeline Observability) & Bộ Kiểm thử Tự động Chương 5
- **Vai trò (Role):** SRE / Developer | **Phân hệ:** API & Storage | **Giai đoạn:** `Sprint 5` | **Ưu tiên:** `Bắt buộc` | **Story Point:** `12`
- **User Story:** Là Kỹ sư SRE, tôi muốn api-service định kỳ thu thập trực tiếp Kafka Consumer Lag, tốc độ log vào, tỷ lệ lỗi parse/DLQ và dung lượng đĩa Elasticsearch mỗi <= 10 giây để phát hiện sớm nguy cơ nghẽn pipeline.
- **Giá trị nghiệp vụ (Business Value):** Giúp đội vận hành quan sát rõ trạng thái bên trong đường ống xử lý log mà không cần dựng cụm giám sát cồng kềnh riêng.
- **Mô tả chi tiết (Description):** Xây dựng KafkaLagCollector, StorageHealthCollector và endpoint GET /api/v1/observability/metrics kèm cảnh báo sức khỏe khi đĩa >= 80% hoặc backlog dâng cao.
- **Điều kiện bắt đầu (Precondition):** Kafka, Elasticsearch và Redis counters của worker đã hoạt động.
- **Kết quả sau hoàn thành (Postcondition):** API trả JSON metrics chuẩn xác của toàn bộ pipeline với độ tươi dữ liệu <= 10 giây.
- **Quy tắc liên quan (Business Rules):** `BR-10`
- **Ánh xạ Báo cáo (FR / NFR / QAS):** FR-08, NFR-06; QAS-05; Bảng PL.1, TC-F08, TC-NFR05
- **Phụ thuộc Story (Dependency):** CSLA-03-US-002, CSLA-06-US-002
- **Các Task triển khai trực thuộc:** `API-016`, `API-017`, `API-018`
- **Ghi chú:** Giải quyết trực tiếp yêu cầu tự giám sát đề bài 78219

### `CSLA-09-US-002` — Trang Giao diện Pipeline Observability trực quan thời gian thực bằng biểu đồ Recharts
- **Epic gốc:** `CSLA-09` — Giám sát Sức khỏe Nội tại (Pipeline Observability) & Bộ Kiểm thử Tự động Chương 5
- **Vai trò (Role):** SRE / Developer | **Phân hệ:** Web Dashboard | **Giai đoạn:** `Sprint 5` | **Ưu tiên:** `Bắt buộc` | **Story Point:** `4`
- **User Story:** Là Kỹ sư SRE, tôi muốn theo dõi trực tiếp tốc độ tiếp nhận (events/min), kích thước Queue Backlog, tỷ lệ lỗi DLQ và dung lượng Hot Storage trên trang Pipeline Observability tự động làm mới mỗi <= 10s.
- **Giá trị nghiệp vụ (Business Value):** Trực quan hóa tức thời hiệu ứng hấp thụ bão log 100k/phút và quá trình giải phóng backlog khi trình diễn Demo.
- **Mô tả chi tiết (Description):** Xây dựng màn hình Dashboard Tổng quan & Pipeline Observability (Màn hình 2 Bảng 3.12) tích hợp biểu đồ đường/vùng Recharts và thẻ trạng thái dịch vụ.
- **Điều kiện bắt đầu (Precondition):** API GET /api/v1/observability/metrics đã hoạt động.
- **Kết quả sau hoàn thành (Postcondition):** Giao diện tự động cập nhật mượt mà mỗi 5–10 giây, phản ánh trung thực tải thực tế của hệ thống.
- **Quy tắc liên quan (Business Rules):** `BR-10`
- **Ánh xạ Báo cáo (FR / NFR / QAS):** FR-08, NFR-06; Bảng 3.12, Hình 5.1, TC-F08
- **Phụ thuộc Story (Dependency):** CSLA-09-US-001
- **Các Task triển khai trực thuộc:** `WEB-007`
- **Ghi chú:** Dùng để chụp minh chứng Hình 5.1 cho Chương 5

### `CSLA-09-US-003` — Bộ Script Tự động Kiểm thử Chức năng (TC-F01..09), Đo đạc NFR (TC-NFR01..06) & Nghiệm thu Chương 5
- **Epic gốc:** `CSLA-09` — Giám sát Sức khỏe Nội tại (Pipeline Observability) & Bộ Kiểm thử Tự động Chương 5
- **Vai trò (Role):** Developer / QA | **Phân hệ:** Infra & Testing, Stream & Worker, API & Storage | **Giai đoạn:** `Sprint 6` | **Ưu tiên:** `Bắt buộc` | **Story Point:** `28`
- **User Story:** Là Developer / QA (La Văn Hiến), tôi muốn xây dựng bộ script tự động thực thi và đo đạc toàn bộ 15 kịch bản kiểm thử Bảng 5.1 & 5.2 để xuất số liệu thực nghiệm chính xác và chụp đủ Hình 5.1–5.4.
- **Giá trị nghiệp vụ (Business Value):** Chứng minh bằng số liệu định lượng thực tế rằng bản Demo đáp ứng trọn vẹn mọi cam kết kiến trúc và ATAM.
- **Mô tả chi tiết (Description):** Viết scripts/verify-ch5.ts đo latency cảnh báo, failover <= 15s, 0% mất log, CPU/RAM Agent, p95 search <= 3s, 100% DLQ, nén ILM >= 60%, 100% PII masked; điền Chương 5 và diễn tập thuyết trình Demo.
- **Điều kiện bắt đầu (Precondition):** Toàn bộ dịch vụ trong docker-compose.yml đã tích hợp hoàn chỉnh.
- **Kết quả sau hoàn thành (Postcondition):** 15/15 kịch bản đạt PASS; xuất báo cáo số liệu thực tế và hoàn thiện toàn bộ hình ảnh Chương 5 & Phụ lục D.
- **Quy tắc liên quan (Business Rules):** `BR-01`, `BR-02`, `BR-03`, `BR-04`, `BR-05`, `BR-08`, `BR-10`
- **Ánh xạ Báo cáo (FR / NFR / QAS):** Chương 5 (Bảng 5.1, Bảng 5.2, Hình 5.1–5.4), Phụ lục D
- **Phụ thuộc Story (Dependency):** CSLA-02-US-002, CSLA-04-US-002, CSLA-07-US-002, CSLA-08-US-002, CSLA-09-US-002
- **Các Task triển khai trực thuộc:** `INF-001`, `INF-013`, `INF-014`, `INF-015`, `INF-016`, `INF-017`, `INF-018`, `STR-011`, `STR-018`, `API-019`
- **Ghi chú:** Đã chốt ma trận kiểm thử ở Sprint 1; đầu ra cốt lõi của La Văn Hiến
