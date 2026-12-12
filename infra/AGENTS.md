---
description: Quy tắc cục bộ cho hạ tầng Docker Compose, Apache Kafka KRaft, Fluent Bit, Elasticsearch ILM và Nginx Reverse Proxy (Phân hệ Chương 5 - La Văn Hiến).
---

# AGENTS.md (`infra/`) — Quy Tắc Hạ Tầng & Đóng Gói Container

Áp dụng cho mọi cấu hình trong `infra/` và file `docker-compose.yml` ở thư mục gốc.

## 1. Đồng bộ File `docker-compose.yml` & Định mức Tài nguyên (~5 GB RAM)

- Để lệnh `docker compose up -d` tại thư mục gốc hoạt động đúng Phụ lục B Bước 3, `docker-compose.yml` chính đặt ở thư mục gốc và mount cấu hình từ `./infra/*` (đồng bộ bản tham chiếu tại `infra/docker-compose.yml` hoặc dùng `include`).
- Máy chạy Demo có **~13.9 GB RAM**; bắt buộc khai báo `mem_limit` cho từng container không vượt ngưỡng sau:
  - `elasticsearch` (`8.12.2`): `mem_limit: 2048m`, `ES_JAVA_OPTS="-Xms1g -Xmx1g"`, `discovery.type=single-node`, `xpack.security.enabled=false` (hoặc bật auth đồng bộ `.env`).
  - `kafka` (`apache/kafka:3.7.0` KRaft, **không dùng ZooKeeper**): `mem_limit: 1024m`, `KAFKA_HEAP_OPTS="-Xms512m -Xmx512m"`.
  - `postgres` (`postgres:16-alpine`): `mem_limit: 256m`.
  - `redis` (`redis:7-alpine`): `mem_limit: 128m`.
  - `fluent-bit` (`fluent/fluent-bit:3.0`): **`mem_limit: 150m`**, **`cpus: "0.30"`** (ràng buộc cứng để PASS kịch bản **`TC-NFR03`**: RAM <= 150 MB, CPU <= 3%).
  - `alert-service`: `mem_limit: 256m` | `log-worker-service`: `mem_limit: 384m` | `api-service`: `mem_limit: 384m` | `nginx`: `mem_limit: 128m`.

## 2. Cấu hình Apache Kafka KRaft & Topics

- Bắt buộc cấu hình **2 listeners** trên Kafka để vừa chạy trong mạng Docker vừa chạy được `npm run log-generator` / `npm run verify:ch5` trực tiếp từ máy host Windows:
  - Nội bộ Docker (`INTERNAL`): `kafka:9092`
  - Máy host (`EXTERNAL`): `localhost:29092`
- Dùng init-container `kafka-init` đảm bảo tạo sẵn 2 topics trước khi các consumer khởi chạy:
  - `raw-logs`: **`--partitions 3 --replication-factor 1`** (3 partitions là điều kiện bắt buộc để chạy song song nhiều replicas `log-worker-service` và đo rebalance failover `<= 15s` ở **`TC-NFR02`**).
  - `dead-letter-queue`: `--partitions 1 --replication-factor 1`.

## 3. Cấu hình Fluent Bit (`infra/fluent-bit/`)

- Phải bật cơ chế đệm đĩa cục bộ chống mất dữ liệu mạng gián đoạn phục vụ **`TC-F01`**:
  - Trong `[SERVICE]`: `storage.path /fluent-bit/buffer`, `storage.sync normal`, `storage.backlog.mem_limit 5M`.
  - Trong `[INPUT]` (`tail`): đọc `/var/log/csla/*.log`, `storage.type filesystem`, `Mem_Buf_Limit 10M`.
  - Trong `[OUTPUT]` (`kafka`): `Brokers kafka:9092`, `Topics raw-logs`, `storage.total_limit_size 500M`, `Retry_Limit False`.

## 4. Chính sách Elasticsearch ILM (`infra/elasticsearch/init-es-ilm.sh`)

- Khởi tạo tự động policy `csla-ilm-policy` gồm đủ 4 pha khớp Bảng 3.11:
  - `hot` (`min_age: 0ms`) -> `warm` (`min_age: 7d`, `readonly`, `forcemerge: max_num_segments=1`) -> `cold` (`min_age: 30d`) -> `delete` (`min_age: 90d`).
- Gắn Index Template `csla-logs-template` cho pattern `logs-*` với mapping đúng 9 trường chuẩn Bảng 3.10 và hỗ trợ `index.codec: best_compression` cho chỉ mục tầng Cold (giảm >= 60% dung lượng ở **`TC-F05` / `TC-NFR06`**).

## 5. Nginx Reverse Proxy (`infra/nginx/nginx.conf`)

- Mở cổng ngoài **`3000:80`** (`http://localhost:3000`).
- Phục vụ tĩnh bản build của `web-dashboard` (fallback `try_files $uri /index.html` cho React Router) và proxy `/api/` sang `http://api-service:4000/api/`.
- Cấu hình `limit_req_zone` với `rate=100r/s` và `burst=100 nodelay` để vừa thực thi Rate Limiting vừa không làm rớt bài test 50 truy vấn đồng thời (**`TC-NFR04`**).
