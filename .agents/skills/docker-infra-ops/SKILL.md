---
name: docker-infra-ops
description: >-
  Use this skill when setting up, starting, inspecting, scaling, or debugging the CSLA Docker Compose
  infrastructure (Apache Kafka KRaft, Elasticsearch 8.x with 4-tier ILM, PostgreSQL 16, Redis 7,
  Fluent Bit filesystem buffer, and Nginx Reverse Proxy on port 3000) on a ~14 GB RAM machine.
---

# Docker Compose & Infrastructure Operations (CSLA)

Runbook chuẩn vận hành cụm hạ tầng bản Demo CSLA trên Windows PowerShell (`pwsh`) đảm bảo không vượt trần **~5.2 GB RAM**.

## 1. Kiểm tra Trước Khi Khởi chạy (Pre-flight Check)

1. Xác nhận Docker Engine đang hoạt động:
   ```powershell
   docker info --format "Server={{.ServerVersion}} | Mem={{.MemTotal}}"
   ```
   *(Nếu báo lỗi daemon chưa chạy, nhắc người dùng bật Docker Desktop trước khi tiếp tục).*
2. Đảm bảo đã tạo `.env` từ `.env.example`:
   ```powershell
   if (!(Test-Path .env)) { Copy-Item .env.example .env }
   ```
3. Kiểm tra cú pháp `docker-compose.yml`:
   ```powershell
   docker compose config --quiet
   ```

## 2. Thứ tự Khởi chạy & Kiểm tra Sức khỏe Từng Tầng

1. **Bật tầng dữ liệu & Message Broker trước:**
   ```powershell
   docker compose up -d postgres redis kafka elasticsearch
   docker compose ps
   ```
2. **Xác nhận Kafka KRaft đã tạo đủ 2 topics (`raw-logs` 3 partitions & `dead-letter-queue`):**
   ```powershell
   docker compose exec kafka /opt/kafka/bin/kafka-topics.sh --bootstrap-server kafka:9092 --describe
   ```
3. **Xác nhận Elasticsearch 8.x đã nạp chính sách ILM 4 tầng (`csla-ilm-policy`):**
   ```powershell
   Invoke-RestMethod -Uri "http://localhost:9200/_ilm/policy/csla-ilm-policy" | ConvertTo-Json -Depth 4
   ```
4. **Bật Fluent Bit, 3 dịch vụ NestJS, Web Dashboard và Nginx Reverse Proxy:**
   ```powershell
   docker compose up -d --build
   docker compose ps
   ```

## 3. Kiểm toán Trần Bộ nhớ RAM & Giới hạn Fluent Bit (`TC-NFR03`)

Chạy lệnh sau để xác minh tổng RAM toàn cụm nằm trong ngưỡng **4.5 – 5.2 GB** và `fluent-bit` thỏa mãn **`CPU <= 3%`**, **`RAM <= 150 MB`**:

```powershell
docker stats --no-stream --format "table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.MemPerc}}"
```

## 4. Thao tác Mô phỏng Sự cố Hạ tầng Phục vụ Kiểm thử Chương 5

- **Test đệm đĩa cục bộ Fluent Bit khi đứt mạng Kafka (`TC-F01`):**
  ```powershell
  docker compose pause kafka
  # Ghi 500 dòng log qua log-generator --mode=file, chờ 30 giây:
  docker compose unpause kafka
  ```
- **Test mở rộng ngang & Failover Worker `<= 15s` khi bão log (`TC-NFR02`):**
  ```powershell
  docker compose up -d --scale log-worker-service=2
  # Giữa lúc log-generator bắn 100.000 events/phút, dừng đột ngột 1 container worker:
  $victim = (docker compose ps -q log-worker-service | Select-Object -First 1)
  docker kill $victim
  ```
