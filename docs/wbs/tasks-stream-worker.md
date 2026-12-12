# Phân hệ Xử lý Luồng Hot Path, Cold Path & Shared (`STR-001` → `STR-018`)

> Nguồn đồng bộ 1:1 từ sheet **`Tasks - Stream & Worker`** trong file `docs/Kế hoạch triển khai demo chương trình - CSLA.xlsx`.
> Tổng khối lượng phân hệ: **18 Tasks** — **59 Story Points**.

## Bảng Tổng hợp Nhanh

| Mã Task | Đợt (Wave) | Sprint | Tên công việc | Phụ trách | Ưu tiên | SP | Phụ thuộc | Trạng thái |
| :---: | :---: | :---: | :--- | :--- | :---: | :-: | :--- | :---: |
| `STR-001` | Đợt 1 | Sprint 2 | Xây dựng gói shared/dtos định nghĩa RawLogEvent, NormalizedLogDocument (Bảng 3.10) & hằng số Kafka Topics | **Vũ Anh Minh** | Bắt buộc | 3 | `INF-002`, `STR-012` | Chưa thực hiện |
| `STR-002` | Đợt 0 | Sprint 1 | Đặc tả quy trình phát hiện sự cố tức thời Hot Path (<= 30s), khử trùng lặp Redis & thông báo Telegram | **Nguyễn Trung Hiếu** | Bắt buộc | 2 | Không | Hoàn thành |
| `STR-003` | Đợt 4 | Sprint 3 | Khởi tạo dịch vụ NestJS apps/alert-service theo cấu trúc Modular 3 lớp, kết nối Prisma, Redis & Winston Logger | **Nguyễn Trung Hiếu** | Bắt buộc | 3 | `STR-001`, `STR-002`, `API-004` | Chưa thực hiện |
| `STR-004` | Đợt 4 | Sprint 3 | Xây dựng HotPathKafkaConsumer đọc trực tiếp topic raw-logs trên RAM theo Consumer Group độc lập | **Nguyễn Trung Hiếu** | Bắt buộc | 3 | `STR-003`, `INF-004` | Chưa thực hiện |
| `STR-005` | Đợt 4 | Sprint 3 | Xây dựng RuleEngineService lưu cache alert_rules trên RAM, khớp lỗi FATAL/CRITICAL & ngưỡng tần suất HTTP 5xx | **Nguyễn Trung Hiếu** | Bắt buộc | 4 | `STR-004` | Chưa thực hiện |
| `STR-006` | Đợt 4 | Sprint 3 | Hiện thực khóa nguyên tử Redis (SET incident:{hash} 1 NX EX 60) & gom nhóm biến đếm incident_count trên PG | **Nguyễn Trung Hiếu** | Bắt buộc | 4 | `STR-005` | Chưa thực hiện |
| `STR-007` | Đợt 4 | Sprint 3 | Thiết kế interface INotificationChannel (Strategy & Adapter Pattern) kèm cơ chế fallback khi lỗi kênh chính | **Nguyễn Trung Hiếu** | Bắt buộc | 3 | `STR-006` | Chưa thực hiện |
| `STR-008` | Đợt 4 | Sprint 3 | Xây dựng TelegramChannel gọi HTTPS Telegram Bot API gửi tin nhắn khẩn kèm độ trễ & liên kết Deep-link | **Nguyễn Trung Hiếu** | Bắt buộc | 4 | `STR-007` | Chưa thực hiện |
| `STR-009` | Đợt 4 | Sprint 3 | Xây dựng EmailChannel (Nodemailer SMTP qua biến môi trường .env) gửi thông báo sự cố chi tiết | **Nguyễn Trung Hiếu** | Quan trọng | 3 | `STR-007` | Chưa thực hiện |
| `STR-010` | Đợt 7 | Sprint 5 | Hiện thực subscriber lắng nghe Redis Pub/Sub (rules:updated) trên alert-service để nạp lại rule 0s downtime | **Nguyễn Trung Hiếu** | Quan trọng | 4 | `STR-005`, `API-011` | Chưa thực hiện |
| `STR-011` | Đợt 9 | Sprint 6 | Thiết lập Bot qua @BotFather, tối ưu độ trễ cảnh báo toàn trình <= 30s dưới bão tải & kiểm chứng TC-F03, TC-F04 | **Nguyễn Trung Hiếu** | Bắt buộc | 4 | `INF-012`, `STR-010` | Chưa thực hiện |
| `STR-012` | Đợt 0 | Sprint 1 | Đặc tả hệ thống FR/NFR, Cây giá trị Utility Tree, 5 kịch bản QAS và quy tắc chuẩn hóa/vòng đời dữ liệu Cold Path | **Nguyễn Văn Nghiệp** | Bắt buộc | 2 | Không | Hoàn thành |
| `STR-013` | Đợt 1 | Sprint 2 | Xây dựng PiiMasker trong shared/masking dùng Regex tuyến tính che 100% password, token, email, SĐT thành *** | **Nguyễn Văn Nghiệp** | Bắt buộc | 3 | `STR-001` | Chưa thực hiện |
| `STR-014` | Đợt 4 | Sprint 3 | Khởi tạo apps/log-worker-service & cấu hình Kafka Consumer Group tối ưu thời gian Failover <= 15 giây | **Nguyễn Văn Nghiệp** | Bắt buộc | 3 | `STR-013`, `INF-004` | Chưa thực hiện |
| `STR-015` | Đợt 4 | Sprint 3 | Hiện thực ILogParser & ParserFactory (Factory Method + Strategy) giải mã JSON, Nginx, Syslog & Multiline | **Nguyễn Văn Nghiệp** | Bắt buộc | 4 | `STR-014` | Chưa thực hiện |
| `STR-016` | Đợt 4 | Sprint 3 | Định tuyến 100% dòng log sai định dạng cú pháp sang Kafka topic dead-letter-queue & tăng biến đếm lỗi Redis | **Nguyễn Văn Nghiệp** | Bắt buộc | 3 | `STR-015` | Chưa thực hiện |
| `STR-017` | Đợt 4 | Sprint 3 | Xây dựng ElasticsearchBulkWriter gom lô (500 bản ghi / 1 giây) đẩy qua HTTP _bulk API vào chỉ mục logs-YYYY.MM.DD | **Nguyễn Văn Nghiệp** | Bắt buộc | 4 | `STR-015`, `INF-007` | Chưa thực hiện |
| `STR-018` | Đợt 9 | Sprint 6 | Tinh chỉnh hiệu năng đọc/ghi song song nhiều phân vùng Kafka và phối hợp kiểm chứng TC-F02, TC-NFR02, TC-NFR05 | **Nguyễn Văn Nghiệp** | Bắt buộc | 3 | `INF-012`, `STR-016`, `STR-017` | Chưa thực hiện |

---

## Đặc tả Chi tiết Từng Công việc ( Phục vụ Giao việc cho Agent )

### `STR-001` — Xây dựng gói shared/dtos định nghĩa RawLogEvent, NormalizedLogDocument (Bảng 3.10) & hằng số Kafka Topics
- **User Story:** `CSLA-01-US-001` | **Mô-đun:** Thư viện Dùng chung (shared/dtos) | **Loại công việc:** Phát triển Shared Module
- **Người phụ trách:** **Vũ Anh Minh** | **Giai đoạn:** `Sprint 2` (`Đợt 1`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** Mục 3.4.3a, Bảng 3.10
- **Task tiên quyết (Depends on):** `INF-002`, `STR-012`
- **Mở khóa cho (Unlocks):** `INF-008`, `STR-003`, `STR-013`, `API-002`
- **Tệp mục tiêu dự kiến:** `shared/package.json`, `shared/dtos/log-event.dto.ts`, `shared/constants/kafka.constants.ts`, `shared/index.ts`
- **Kết quả kỳ vọng (Definition of Done):** Cung cấp đầy đủ TypeScript interfaces, kiểu mức độ lỗi (INFO..FATAL) và cấu trúc sự kiện chuẩn cho cả 3 dịch vụ NestJS
- **Cổng kiểm chứng (Verification Gate):** `npm run build --workspace=shared`
- **Ghi chú:** Áp dụng nguyên lý DRY (Bảng 3.13)

### `STR-002` — Đặc tả quy trình phát hiện sự cố tức thời Hot Path (<= 30s), khử trùng lặp Redis & thông báo Telegram
- **User Story:** `CSLA-04-US-001` | **Mô-đun:** Đặc tả Luồng Cảnh báo Hot Path | **Loại công việc:** Phân tích & Thiết kế
- **Người phụ trách:** **Nguyễn Trung Hiếu** | **Giai đoạn:** `Sprint 1` (`Đợt 0`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `2`
- **Ánh xạ Báo cáo:** Chương 1, Mục 3.4.4c (Nghiệp vụ 1)
- **Task tiên quyết (Depends on):** Không (có thể thực hiện độc lập)
- **Mở khóa cho (Unlocks):** `STR-003`
- **Tệp mục tiêu dự kiến:** `docs/Báo cáo KTVTKPM.docx`
- **Kết quả kỳ vọng (Definition of Done):** Hoàn thiện mô tả bối cảnh phân tán, luồng nghiệp vụ Hot Path và trình tự 5 bước xử lý tranh chấp đồng thời (Hình 3.6)
- **Cổng kiểm chứng (Verification Gate):** `Đã nghiệm thu trong Báo cáo Chương 1 & Hình 3.6`
- **Ghi chú:** Đã hoàn thành trong Báo cáo KTVTKPM.docx

### `STR-003` — Khởi tạo dịch vụ NestJS apps/alert-service theo cấu trúc Modular 3 lớp, kết nối Prisma, Redis & Winston Logger
- **User Story:** `CSLA-04-US-001` | **Mô-đun:** Khung Dịch vụ Cảnh báo (alert-service) | **Loại công việc:** Phát triển Hot Path
- **Người phụ trách:** **Nguyễn Trung Hiếu** | **Giai đoạn:** `Sprint 3` (`Đợt 4`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** ADR-01; Mục 3.2.2, Mục 3.4.3b, Bảng 3.14
- **Task tiên quyết (Depends on):** `STR-001`, `STR-002`, `API-004`
- **Mở khóa cho (Unlocks):** `STR-004`
- **Tệp mục tiêu dự kiến:** `apps/alert-service/package.json`, `apps/alert-service/src/main.ts`, `apps/alert-service/src/alert.module.ts`
- **Kết quả kỳ vọng (Definition of Done):** Dịch vụ khởi chạy gọn nhẹ (< 256MB RAM), quản lý Singleton kết nối tới PostgreSQL, Redis 7 và ghi log nội bộ dạng JSON
- **Cổng kiểm chứng (Verification Gate):** `npm run build --workspace=apps/alert-service`
- **Ghi chú:** Tách riêng hoàn toàn khỏi luồng Cold Path

### `STR-004` — Xây dựng HotPathKafkaConsumer đọc trực tiếp topic raw-logs trên RAM theo Consumer Group độc lập
- **User Story:** `CSLA-04-US-001` | **Mô-đun:** Tiêu thụ Luồng Sự kiện (Kafka Stream) | **Loại công việc:** Phát triển Hot Path
- **Người phụ trách:** **Nguyễn Trung Hiếu** | **Giai đoạn:** `Sprint 3` (`Đợt 4`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** FR-03, NFR-01, ADR-02; Bảng 3.6
- **Task tiên quyết (Depends on):** `STR-003`, `INF-004`
- **Mở khóa cho (Unlocks):** `STR-005`, `API-016`
- **Tệp mục tiêu dự kiến:** `apps/alert-service/src/hot-path.consumer.ts`
- **Kết quả kỳ vọng (Definition of Done):** Tiêu thụ sự kiện độ trễ mili-giây bằng group alert-hot-path-group, giải mã nhanh payload JSON/text ngay trên bộ nhớ
- **Cổng kiểm chứng (Verification Gate):** `npm run build --workspace=apps/alert-service`
- **Ghi chú:** Không chờ bước ghi đĩa Elasticsearch

### `STR-005` — Xây dựng RuleEngineService lưu cache alert_rules trên RAM, khớp lỗi FATAL/CRITICAL & ngưỡng tần suất HTTP 5xx
- **User Story:** `CSLA-04-US-001` | **Mô-đun:** Bộ Đối khớp Quy tắc (Rule Engine) | **Loại công việc:** Phát triển Hot Path
- **Người phụ trách:** **Nguyễn Trung Hiếu** | **Giai đoạn:** `Sprint 3` (`Đợt 4`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `4`
- **Ánh xạ Báo cáo:** FR-03, NFR-01; QAS-01, Bảng 3.9
- **Task tiên quyết (Depends on):** `STR-004`
- **Mở khóa cho (Unlocks):** `STR-006`, `STR-010`
- **Tệp mục tiêu dự kiến:** `apps/alert-service/src/rule-engine.service.ts`
- **Kết quả kỳ vọng (Definition of Done):** Đối khớp chính xác 100% điều kiện mức độ lỗi, từ khóa/mã lỗi và đếm ngưỡng trượt theo cửa sổ window_seconds
- **Cổng kiểm chứng (Verification Gate):** `npm run build --workspace=apps/alert-service`
- **Ghi chú:** Tối ưu tốc độ quét trong bộ nhớ RAM

### `STR-006` — Hiện thực khóa nguyên tử Redis (SET incident:{hash} 1 NX EX 60) & gom nhóm biến đếm incident_count trên PG
- **User Story:** `CSLA-04-US-001` | **Mô-đun:** Khử trùng lặp Cảnh báo (Redis Dedup) | **Loại công việc:** Phát triển Hot Path
- **Người phụ trách:** **Nguyễn Trung Hiếu** | **Giai đoạn:** `Sprint 3` (`Đợt 4`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `4`
- **Ánh xạ Báo cáo:** FR-04, ADR-04, R-03; Hình 3.6, TC-F04
- **Task tiên quyết (Depends on):** `STR-005`
- **Mở khóa cho (Unlocks):** `STR-007`, `API-010`
- **Tệp mục tiêu dự kiến:** `apps/alert-service/src/dedup.service.ts`, `apps/alert-service/src/hot-path.consumer.ts`
- **Kết quả kỳ vọng (Definition of Done):** Tạo mới bản ghi incidents khi chưa có khóa; chỉ tăng incident_count khi khóa còn hiệu lực 60s để chống bão thông báo
- **Cổng kiểm chứng (Verification Gate):** `Kiểm tra khóa Redis incident:* TTL 60s & bảng incidents`
- **Ghi chú:** Giải quyết triệt để rủi ro Alert Storm (R-03)

### `STR-007` — Thiết kế interface INotificationChannel (Strategy & Adapter Pattern) kèm cơ chế fallback khi lỗi kênh chính
- **User Story:** `CSLA-04-US-002` | **Mô-đun:** Kiến trúc Kênh Thông báo Đa kênh | **Loại công việc:** Phát triển Hot Path
- **Người phụ trách:** **Nguyễn Trung Hiếu** | **Giai đoạn:** `Sprint 3` (`Đợt 4`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** FR-04; Bảng 3.13 (OCP/LSP), Bảng 3.14, Bảng 4.4 (R5)
- **Task tiên quyết (Depends on):** `STR-006`
- **Mở khóa cho (Unlocks):** `STR-008`, `STR-009`
- **Tệp mục tiêu dự kiến:** `apps/alert-service/src/channels/notification-channel.interface.ts`, `apps/alert-service/src/channels/notification.dispatcher.ts`
- **Kết quả kỳ vọng (Definition of Done):** Cho phép chọn linh hoạt kênh gửi theo cấu hình rule (Telegram / Email) và tự động dự phòng khi kết nối ngoại vi gián đoạn
- **Cổng kiểm chứng (Verification Gate):** `npm run build --workspace=apps/alert-service`
- **Ghi chú:** Tuân thủ đúng mẫu thiết kế đã trình bày ở Chương 3

### `STR-008` — Xây dựng TelegramChannel gọi HTTPS Telegram Bot API gửi tin nhắn khẩn kèm độ trễ & liên kết Deep-link
- **User Story:** `CSLA-04-US-002` | **Mô-đun:** Tích hợp Cảnh báo Telegram Bot Thật | **Loại công việc:** Tích hợp Ngoại vi
- **Người phụ trách:** **Nguyễn Trung Hiếu** | **Giai đoạn:** `Sprint 3` (`Đợt 4`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `4`
- **Ánh xạ Báo cáo:** FR-04, NFR-01, NFR-09; Hình 5.3, TC-NFR01
- **Task tiên quyết (Depends on):** `STR-007`
- **Mở khóa cho (Unlocks):** `WEB-005`
- **Tệp mục tiêu dự kiến:** `apps/alert-service/src/channels/telegram.channel.ts`
- **Kết quả kỳ vọng (Definition of Done):** Tin nhắn hiển thị rõ Severity, Host, Service, Mã lỗi, Thời gian phát hiện và link mở thẳng Log Explorer đã lọc sẵn ngữ cảnh
- **Cổng kiểm chứng (Verification Gate):** `Bắn 1 log FATAL kiểm tra payload/tin nhắn Telegram kèm Deep-link`
- **Ghi chú:** Phục vụ chụp Hình 5.3 và luồng <= 3 clicks

### `STR-009` — Xây dựng EmailChannel (Nodemailer SMTP qua biến môi trường .env) gửi thông báo sự cố chi tiết
- **User Story:** `CSLA-04-US-002` | **Mô-đun:** Tích hợp Cảnh báo Email (SMTP) | **Loại công việc:** Tích hợp Ngoại vi
- **Người phụ trách:** **Nguyễn Trung Hiếu** | **Giai đoạn:** `Sprint 3` (`Đợt 4`) | **Độ ưu tiên:** `Quan trọng` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** FR-04; Mục 3.2.2, Bảng 3.6
- **Task tiên quyết (Depends on):** `STR-007`
- **Mở khóa cho (Unlocks):** Điểm cuối nhánh / Nghiệm thu
- **Tệp mục tiêu dự kiến:** `apps/alert-service/src/channels/email.channel.ts`
- **Kết quả kỳ vọng (Definition of Done):** Hỗ trợ gửi email HTML tới kỹ sư trực ca qua tài khoản SMTP cấu hình sẵn (Gmail App Password / Mailtrap)
- **Cổng kiểm chứng (Verification Gate):** `npm run build --workspace=apps/alert-service`
- **Ghi chú:** Kênh cảnh báo song hành và dự phòng cho Telegram

### `STR-010` — Hiện thực subscriber lắng nghe Redis Pub/Sub (rules:updated) trên alert-service để nạp lại rule 0s downtime
- **User Story:** `CSLA-04-US-003` | **Mô-đun:** Cập nhật Nóng Quy tắc (Hot-Reload) | **Loại công việc:** Phát triển Hot Path
- **Người phụ trách:** **Nguyễn Trung Hiếu** | **Giai đoạn:** `Sprint 5` (`Đợt 7`) | **Độ ưu tiên:** `Quan trọng` | **Story Point:** `4`
- **Ánh xạ Báo cáo:** FR-09, NFR-07; S9, TC-F09, TC-NFR06
- **Task tiên quyết (Depends on):** `STR-005`, `API-011`
- **Mở khóa cho (Unlocks):** `STR-011`, `WEB-008`
- **Tệp mục tiêu dự kiến:** `apps/alert-service/src/rule-engine.service.ts`
- **Kết quả kỳ vọng (Definition of Done):** Đồng bộ tức thì danh sách quy tắc mới vào RAM ngay khi Admin cập nhật trên Web Dashboard mà không cần restart
- **Cổng kiểm chứng (Verification Gate):** `Cập nhật rule qua API -> alert-service nạp lại ngay 0s downtime`
- **Ghi chú:** Đạt tiêu chí 0 giây downtime khi đổi cấu hình

### `STR-011` — Thiết lập Bot qua @BotFather, tối ưu độ trễ cảnh báo toàn trình <= 30s dưới bão tải & kiểm chứng TC-F03, TC-F04
- **User Story:** `CSLA-09-US-003` | **Mô-đun:** Tinh chỉnh & Kiểm chứng Hot Path | **Loại công việc:** Kiểm thử & Tối ưu
- **Người phụ trách:** **Nguyễn Trung Hiếu** | **Giai đoạn:** `Sprint 6` (`Đợt 9`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `4`
- **Ánh xạ Báo cáo:** QAS-01; TC-F03, TC-F04, TC-NFR01
- **Task tiên quyết (Depends on):** `INF-012`, `STR-010`
- **Mở khóa cho (Unlocks):** `INF-013`
- **Tệp mục tiêu dự kiến:** `.env.example`, `apps/alert-service/src/channels/telegram.channel.ts`
- **Kết quả kỳ vọng (Definition of Done):** Xác nhận độ trễ thực tế chỉ mất vài giây ngay cả khi bắn tải cao và chụp minh chứng tin nhắn khử trùng lặp trên Telegram
- **Cổng kiểm chứng (Verification Gate):** `Nhận tin nhắn thật trên Telegram Bot trong <= 30s`
- **Ghi chú:** Phối hợp trực tiếp với La Văn Hiến đo Chương 5

### `STR-012` — Đặc tả hệ thống FR/NFR, Cây giá trị Utility Tree, 5 kịch bản QAS và quy tắc chuẩn hóa/vòng đời dữ liệu Cold Path
- **User Story:** `CSLA-03-US-002` | **Mô-đun:** Đặc tả Yêu cầu, QAS & Chuẩn hóa Cold Path | **Loại công việc:** Phân tích & Thiết kế
- **Người phụ trách:** **Nguyễn Văn Nghiệp** | **Giai đoạn:** `Sprint 1` (`Đợt 0`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `2`
- **Ánh xạ Báo cáo:** Chương 2 (Bảng 2.1–2.12), Bảng 3.10, 3.11
- **Task tiên quyết (Depends on):** Không (có thể thực hiện độc lập)
- **Mở khóa cho (Unlocks):** `INF-007`, `STR-001`
- **Tệp mục tiêu dự kiến:** `docs/Báo cáo KTVTKPM.docx`
- **Kết quả kỳ vọng (Definition of Done):** Hoàn thiện toàn bộ bảng đặc tả yêu cầu Chương 2 và quy chuẩn chuyển đổi dữ liệu đa nguồn về JSON Schema thống nhất
- **Cổng kiểm chứng (Verification Gate):** `Đã nghiệm thu trong Báo cáo Chương 2 & Bảng 3.10–3.11`
- **Ghi chú:** Đã hoàn thành trong Báo cáo KTVTKPM.docx

### `STR-013` — Xây dựng PiiMasker trong shared/masking dùng Regex tuyến tính che 100% password, token, email, SĐT thành ***
- **User Story:** `CSLA-03-US-001` | **Mô-đun:** Bộ lọc Ẩn danh Dữ liệu Nhạy cảm PII | **Loại công việc:** Bảo mật & Làm sạch Dữ liệu
- **Người phụ trách:** **Nguyễn Văn Nghiệp** | **Giai đoạn:** `Sprint 2` (`Đợt 1`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** FR-02, NFR-08, R4; Mục 3.4.3a, TC-F02
- **Task tiên quyết (Depends on):** `STR-001`
- **Mở khóa cho (Unlocks):** `STR-014`
- **Tệp mục tiêu dự kiến:** `shared/masking/pii-masker.ts`, `shared/index.ts`
- **Kết quả kỳ vọng (Definition of Done):** Xử lý nhanh không gây nghẽn CPU (giảm thiểu rủi ro R4), ẩn danh triệt để PII trên cả chuỗi raw và JSON lồng nhau
- **Cổng kiểm chứng (Verification Gate):** `npm run build --workspace=shared (kiểm tra mask password/token/email/phone -> ***)`
- **Ghi chú:** Đặt cờ raw_masked = true cho mọi bản ghi đã lọc

### `STR-014` — Khởi tạo apps/log-worker-service & cấu hình Kafka Consumer Group tối ưu thời gian Failover <= 15 giây
- **User Story:** `CSLA-03-US-002` | **Mô-đun:** Khung Worker Chuẩn hóa (log-worker-service) | **Loại công việc:** Phát triển Cold Path
- **Người phụ trách:** **Nguyễn Văn Nghiệp** | **Giai đoạn:** `Sprint 3` (`Đợt 4`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** NFR-05, QAS-02; Mục 3.4.4b, TC-NFR02
- **Task tiên quyết (Depends on):** `STR-013`, `INF-004`
- **Mở khóa cho (Unlocks):** `STR-015`, `API-016`
- **Tệp mục tiêu dự kiến:** `apps/log-worker-service/package.json`, `apps/log-worker-service/src/main.ts`, `apps/log-worker-service/src/worker.module.ts`
- **Kết quả kỳ vọng (Definition of Done):** Thiết lập group log-worker-cold-path-group với sessionTimeout=9s, heartbeatInterval=2.5s hỗ trợ chạy nhiều replicas song song
- **Cổng kiểm chứng (Verification Gate):** `npm run build --workspace=apps/log-worker-service`
- **Ghi chú:** Sẵn sàng cho bài kiểm thử sập 1 worker khi bão log

### `STR-015` — Hiện thực ILogParser & ParserFactory (Factory Method + Strategy) giải mã JSON, Nginx, Syslog & Multiline
- **User Story:** `CSLA-03-US-002` | **Mô-đun:** Bộ Phân tích Cú pháp Đa định dạng | **Loại công việc:** Phát triển Cold Path
- **Người phụ trách:** **Nguyễn Văn Nghiệp** | **Giai đoạn:** `Sprint 3` (`Đợt 4`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `4`
- **Ánh xạ Báo cáo:** FR-02; Bảng 3.10, Bảng 3.14, TC-F02
- **Task tiên quyết (Depends on):** `STR-014`
- **Mở khóa cho (Unlocks):** `STR-016`, `STR-017`
- **Tệp mục tiêu dự kiến:** `apps/log-worker-service/src/parsers/parser.interface.ts`, `apps/log-worker-service/src/parsers/parser.factory.ts`
- **Kết quả kỳ vọng (Definition of Done):** Chuyển đổi chính xác cả 4 loại định dạng log phổ biến về cấu trúc 9 trường chuẩn (@timestamp UTC, host, service_name...)
- **Cổng kiểm chứng (Verification Gate):** `Kiểm tra parse đủ 4 định dạng JSON, Nginx, Syslog, Multiline`
- **Ghi chú:** Tự động nhận diện định dạng nguồn và trích xuất trace_id

### `STR-016` — Định tuyến 100% dòng log sai định dạng cú pháp sang Kafka topic dead-letter-queue & tăng biến đếm lỗi Redis
- **User Story:** `CSLA-03-US-002` | **Mô-đun:** Xử lý Ngoại lệ & Hàng đợi lỗi (DLQ) | **Loại công việc:** Chịu lỗi & Observability
- **Người phụ trách:** **Nguyễn Văn Nghiệp** | **Giai đoạn:** `Sprint 3` (`Đợt 4`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** FR-02, NFR-06, QAS-05; TC-NFR05
- **Task tiên quyết (Depends on):** `STR-015`
- **Mở khóa cho (Unlocks):** `STR-018`, `API-017`
- **Tệp mục tiêu dự kiến:** `apps/log-worker-service/src/dlq.producer.ts`, `apps/log-worker-service/src/cold-path.consumer.ts`
- **Kết quả kỳ vọng (Definition of Done):** Cô lập hoàn toàn dữ liệu lỗi không làm văng tiến trình Worker, lưu kèm nguyên nhân lỗi parse phục vụ hậu kiểm
- **Cổng kiểm chứng (Verification Gate):** `Bơm log lỗi cú pháp kiểm tra message vào topic dead-letter-queue`
- **Ghi chú:** Đảm bảo 0% log hỏng bị bỏ sót âm thầm

### `STR-017` — Xây dựng ElasticsearchBulkWriter gom lô (500 bản ghi / 1 giây) đẩy qua HTTP _bulk API vào chỉ mục logs-YYYY.MM.DD
- **User Story:** `CSLA-05-US-001` | **Mô-đun:** Ghi Lô Tốc độ cao (Elasticsearch Bulk) | **Loại công việc:** Lưu trữ Cold Path
- **Người phụ trách:** **Nguyễn Văn Nghiệp** | **Giai đoạn:** `Sprint 3` (`Đợt 4`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `4`
- **Ánh xạ Báo cáo:** FR-05, NFR-02, ADR-03; Bảng 3.6
- **Task tiên quyết (Depends on):** `STR-015`, `INF-007`
- **Mở khóa cho (Unlocks):** `STR-018`, `API-008`, `API-012`, `API-017`
- **Tệp mục tiêu dự kiến:** `apps/log-worker-service/src/es-bulk.writer.ts`
- **Kết quả kỳ vọng (Definition of Done):** Tối ưu thông lượng ghi đĩa trên Elasticsearch ở mức tải 100.000 sự kiện/phút và kiểm soát bộ nhớ đệm chống tràn RAM (OOM)
- **Cổng kiểm chứng (Verification Gate):** `Invoke-RestMethod http://localhost:9200/logs-*/_count`
- **Ghi chú:** Áp dụng cơ chế Backpressure (Mục 3.4.4b)

### `STR-018` — Tinh chỉnh hiệu năng đọc/ghi song song nhiều phân vùng Kafka và phối hợp kiểm chứng TC-F02, TC-NFR02, TC-NFR05
- **User Story:** `CSLA-09-US-003` | **Mô-đun:** Tối ưu Thông lượng & Kiểm chứng Cold Path | **Loại công việc:** Kiểm thử & Tối ưu
- **Người phụ trách:** **Nguyễn Văn Nghiệp** | **Giai đoạn:** `Sprint 6` (`Đợt 9`) | **Độ ưu tiên:** `Bắt buộc` | **Story Point:** `3`
- **Ánh xạ Báo cáo:** QAS-02, QAS-05; TC-F02, TC-NFR02, TC-NFR05
- **Task tiên quyết (Depends on):** `INF-012`, `STR-016`, `STR-017`
- **Mở khóa cho (Unlocks):** `INF-013`
- **Tệp mục tiêu dự kiến:** `apps/log-worker-service/src/es-bulk.writer.ts`
- **Kết quả kỳ vọng (Definition of Done):** Đảm bảo 0% mất dữ liệu log quan trọng khi chạy nhiều worker, 100% PII bị che dấu và 100% log hỏng vào đúng DLQ
- **Cổng kiểm chứng (Verification Gate):** `Chạy 2 replicas worker dưới tải 100k/phút không tràn RAM, 0% mất log`
- **Ghi chú:** Phối hợp đo kiểm thực nghiệm cùng La Văn Hiến
