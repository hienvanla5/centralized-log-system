---
name: nestjs-service-scaffold
description: >-
  Use this skill when creating or modifying any of the three CSLA NestJS backend services
  (apps/alert-service, apps/log-worker-service, apps/api-service) to enforce the Modular 3-Layer
  structure, @csla/shared contracts, and the 5 mandatory GoF Design Patterns from Chapter 3.
---

# NestJS Modular 3-Layer & GoF Patterns Blueprint (CSLA)

Quy chuẩn kiến trúc bắt buộc để mã nguồn của 3 dịch vụ Backend khớp 100% với **Mục 3.4.3b** và **Bảng 3.13 – 3.14** trong Báo cáo học phần.

## 1. Cấu trúc Modular 3 Lớp Chuẩn Trong Mỗi Service

```text
apps/<service-name>/src/
├── main.ts                    # Bootstrap NestJS + Winston JSON Logger + Graceful Shutdown hooks
├── <root>.module.ts           # Ghép nối các feature modules & Singleton Infrastructure Providers
├── presentation/              # Lớp 1: HTTP Controllers (+ JwtAuthGuard/RolesGuard) hoặc Kafka Consumers
├── application/               # Lớp 2: Business Services (RuleEngine, LogSearch, BatchReport, Observability)
└── infrastructure/            # Lớp 3: Prisma Repositories & External Adapters (ES, Redis, Kafka, Telegram, SMTP)
```

- **Bắt buộc bật `app.enableShutdownHooks()`** trong `main.ts` để khi container nhận tín hiệu `SIGTERM` (hoặc khi test failover), Kafka Consumer và Bulk Writer đóng kết nối gọn gàng, hạn chế mất dữ liệu đang xử lý.

## 2. Ánh xạ Chính xác 5 Mẫu Thiết kế GoF (Bảng 3.14)

Khi viết code, đặt tên class/interface rõ ràng theo đúng 5 mẫu đã cam kết trong Báo cáo để dễ dàng trình bày và vấn đáp:

1. **Singleton Pattern (`infrastructure/clients/`):**
   - Khai báo `PrismaService`, `RedisClientProvider`, `ElasticsearchClientProvider`, `KafkaAdminProvider` ở phạm vi `@Global()` module (`Scope.DEFAULT` singleton) để dùng chung duy nhất 1 connection pool trên mỗi tiến trình.
2. **Factory Method (`apps/log-worker-service/src/parsers/parser.factory.ts`):**
   - `ParserFactory.getParser(rawLine: string): ILogParser` tự động nhận diện dấu hiệu đầu dòng (`{` -> `JsonLogParser`, định dạng Nginx access/error -> `NginxLogParser`, tiền tố `<PRI>`/tháng Syslog -> `SyslogParser`, dòng nối tiếp `at ...` / `Error:` -> `MultilineLogParser`).
3. **Strategy Pattern (`ILogParser` & `INotificationChannel`):**
   - Định nghĩa hợp đồng `ILogParser.parse(raw: string): NormalizedLogDocument` và `INotificationChannel.send(alert: AlertNotificationPayload): Promise<void>`.
4. **Adapter Pattern (`TelegramChannel`, `EmailChannel`, `ElasticsearchSearchAdapter`):**
   - Bọc API bên thứ ba (`fetch` tới `api.telegram.org`, `nodemailer`, `@elastic/elasticsearch`) bên dưới interface nội bộ của tầng Application để dễ thay thế hoặc mock khi kiểm thử.
5. **Observer Pattern (Kafka Pub/Sub & Redis Pub/Sub):**
   - Kafka topic `raw-logs` phát đồng thời cho 2 observers độc lập (`alert-service` và `log-worker-service`); Redis kênh `rules:updated` phát sự kiện cập nhật cấu hình động từ `api-service` sang `alert-service` (`0s downtime`).

## 3. Kiểm chứng Sau Khi Sửa Dịch vụ NestJS

1. Kiểm tra biên dịch TypeScript nghiêm ngặt:
   ```powershell
   npm run build --workspace=apps/<service-name>
   ```
2. Đảm bảo mọi kiểu dữ liệu log đều import từ `@csla/shared`, không khai báo trùng interface cục bộ.
