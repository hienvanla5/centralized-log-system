import { apiClient } from './api-client';

export interface ObservabilityHistoryPoint {
  timestamp: string;
  ingestionRatePerMin: number;
  hotPathGroupLag: number;
  coldPathGroupLag: number;
  totalQueueBacklog: number;
  dlqCount: number;
  parseErrorRatePercent: number;
  diskUsedPercent: number;
}

export interface ObservabilityMetricsResponse {
  timestamp: string;
  ingestionRatePerMin: number;
  totalIngested: number;
  kafkaLag: {
    hotPathGroupLag: number;
    coldPathGroupLag: number;
    totalQueueBacklog: number;
  };
  dlq: {
    dlqCount: number;
    parseErrorRatePercent: number;
  };
  elasticsearch: {
    status: 'green' | 'yellow' | 'red' | 'unknown';
    totalDocs: number;
    storeSizeBytes: number;
    diskUsedPercent: number;
    activeShards: number;
  };
  alerts: {
    diskHighWarning: boolean;
    backlogHighWarning: boolean;
  };
  collectedAgeMs: number;
  refreshIntervalSeconds: number;
  thresholds: {
    diskWarnPercent: number;
    backlogWarnThreshold: number;
  };
  serviceHealth: {
    kafka: boolean;
    elasticsearch: boolean;
    redis: boolean;
    postgres: boolean;
  };
  alertSentCount: number;
  history: ObservabilityHistoryPoint[];
}

export async function fetchObservabilityMetricsApi(
  force = false,
): Promise<ObservabilityMetricsResponse> {
  const { data } = await apiClient.get<ObservabilityMetricsResponse>('/observability/metrics', {
    params: force ? { force: 'true' } : undefined,
  });
  return data;
}
