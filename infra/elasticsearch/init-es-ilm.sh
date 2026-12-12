#!/bin/sh
set -eu

ES_URL="${ELASTICSEARCH_URL:-http://elasticsearch:9200}"

echo "[CSLA ES-Init] Waiting for Elasticsearch at ${ES_URL}..."
until curl -fsS "${ES_URL}/_cluster/health" > /dev/null 2>&1; do
  sleep 2
done

echo "[CSLA ES-Init] 1/3 Registering 4-tier ILM Policy (csla-ilm-policy: Hot/Warm/Cold/Delete)..."
curl -fsS -X PUT "${ES_URL}/_ilm/policy/csla-ilm-policy" \
  -H "Content-Type: application/json" \
  -d '{
    "policy": {
      "phases": {
        "hot": {
          "min_age": "0ms",
          "actions": {
            "set_priority": { "priority": 100 }
          }
        },
        "warm": {
          "min_age": "7d",
          "actions": {
            "readonly": {},
            "forcemerge": { "max_num_segments": 1 },
            "set_priority": { "priority": 50 }
          }
        },
        "cold": {
          "min_age": "30d",
          "actions": {
            "set_priority": { "priority": 0 }
          }
        },
        "delete": {
          "min_age": "90d",
          "actions": {
            "delete": {}
          }
        }
      }
    }
  }'
echo ""

echo "[CSLA ES-Init] 2/3 Registering Index Template (csla-logs-template -> logs-*, Table 3.10 9-field schema)..."
curl -fsS -X PUT "${ES_URL}/_index_template/csla-logs-template" \
  -H "Content-Type: application/json" \
  -d '{
    "index_patterns": ["logs-*"],
    "priority": 500,
    "template": {
      "settings": {
        "number_of_shards": 1,
        "number_of_replicas": 0,
        "index.lifecycle.name": "csla-ilm-policy",
        "index.refresh_interval": "1s"
      },
      "mappings": {
        "properties": {
          "@timestamp": { "type": "date" },
          "host": { "type": "keyword" },
          "service_name": { "type": "keyword" },
          "severity": { "type": "keyword" },
          "trace_id": { "type": "keyword" },
          "error_code": { "type": "keyword" },
          "message": { "type": "text" },
          "raw_masked": { "type": "boolean" },
          "metadata": { "type": "object", "dynamic": true }
        }
      }
    }
  }'
echo ""

echo "[CSLA ES-Init] 3/3 Registering Cold Compression Template (logs-cold-* with best_compression for TC-F05/TC-NFR06)..."
curl -fsS -X PUT "${ES_URL}/_index_template/csla-logs-cold-template" \
  -H "Content-Type: application/json" \
  -d '{
    "index_patterns": ["logs-cold-*"],
    "priority": 600,
    "template": {
      "settings": {
        "number_of_shards": 1,
        "number_of_replicas": 0,
        "index.lifecycle.name": "csla-ilm-policy",
        "index.codec": "best_compression"
      },
      "mappings": {
        "properties": {
          "@timestamp": { "type": "date" },
          "host": { "type": "keyword" },
          "service_name": { "type": "keyword" },
          "severity": { "type": "keyword" },
          "trace_id": { "type": "keyword" },
          "error_code": { "type": "keyword" },
          "message": { "type": "text" },
          "raw_masked": { "type": "boolean" },
          "metadata": { "type": "object", "dynamic": true }
        }
      }
    }
  }'
echo ""

echo "[CSLA ES-Init] Completed successfully!"
