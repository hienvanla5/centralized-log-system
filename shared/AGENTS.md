---
description: Quy tắc cục bộ cho thư viện dùng chung @csla/shared (JSON Log Schema Bảng 3.10, Event DTOs và bộ lọc PII Masking tuyến tính).
---

# AGENTS.md (`shared/`) — Quy Tắc Gói Dùng Chung `@csla/shared`

Thư mục `shared/` cung cấp hợp đồng dữ liệu và bộ lọc làm sạch PII dùng chung cho cả 3 dịch vụ NestJS, `log-generator`, `web-dashboard` và bộ script kiểm thử `scripts/`.

## 1. Ràng buộc Phụ thuộc Gọn Nhẹ

- Giữ `@csla/shared` là **pure TypeScript** (không kéo `@nestjs/*`, `@prisma/client`, `react` hay thư viện I/O nặng vào `dependencies`) để mọi ứng dụng backend, CLI và frontend import không bị xung đột môi trường.

## 2. Hợp đồng Lược đồ Tài liệu Log Chuẩn (Khớp 100% Bảng 3.10 Báo cáo)

Mọi bộ Parser và truy vấn Elasticsearch phải tuân thủ chính xác cấu trúc `NormalizedLogDocument`:

```typescript
export type LogSeverity = 'INFO' | 'WARN' | 'ERROR' | 'CRITICAL' | 'FATAL';

export interface NormalizedLogDocument {
  '@timestamp': string;                 // ISO-8601 UTC
  host: string;                         // keyword (vd: srv-payment-01)
  service_name: string;                 // keyword (auth, cart, order, payment...)
  severity: LogSeverity;                // keyword
  trace_id: string;                     // keyword (phục vụ Filter by trace_id)
  error_code: string | null;            // keyword (vd: ERR_PAYMENT_GATEWAY_TIMEOUT, 500)
  message: string;                      // text (ĐÃ QUA PII MASKING)
  raw_masked: boolean;                  // true sau khi đã chạy qua PiiMasker
  metadata?: Record<string, unknown>;   // HTTP status, url_path, latency_ms, stack_trace...
}
```

## 3. Quy chuẩn Bộ lọc `PiiMasker` (`shared/masking/pii-masker.ts`)

- **Chống nghẽn CPU (`R4` Bảng 4.3):** Chỉ sử dụng biểu thức Regex tuyến tính `O(n)`, không dùng nested quantifiers gây catastrophic backtracking khi bắn tải 100.000 sự kiện/phút.
- **Độ phủ 100% trường nhạy cảm (`TC-F02`, `TC-NFR06`):** Phải thay thế triệt để giá trị của các mẫu sau bằng `***`:
  1. Mật khẩu trong chuỗi key-value / JSON / query string: `(password|passwd|pwd|secret)\s*[:=]\s*["']?[^"'\s,&}]+["']?`
  2. Token xác thực & Header JWT: `(Bearer\s+)[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+` và `(token|api_key|apikey|access_token)\s*[:=]\s*["']?[^"'\s,&}]+["']?`
  3. Địa chỉ Email: `[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}`
  4. Số điện thoại Việt Nam / Quốc tế (10–12 chữ số): `(?<!\d)(\+?84|0)[35789]\d{8}(?!\d)`
- Khi áp dụng lên object `metadata`, thực hiện đệ quy an toàn (giới hạn độ sâu `maxDepth = 5`) và luôn gán `raw_masked = true`.
