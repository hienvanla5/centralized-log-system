import { apiClient } from './api-client';

export interface SeverityCountMap {
  INFO: number;
  WARN: number;
  ERROR: number;
  CRITICAL: number;
  FATAL: number;
}

export interface TopErrorItem {
  errorCode: string;
  count: number;
  percentage: number;
  primaryService: string;
}

export interface ServiceHealthItem {
  serviceName: string;
  totalLogs: number;
  errorCount: number;
  errorRate: number;
  slaPercentage: number;
}

export interface HourlyTrendBucket {
  timestamp: string;
  totalLogs: number;
  errorCount: number;
  errorRate: number;
}

export interface DailyReportSummary {
  generatedAt: string;
  dataSource: 'elasticsearch';
  operationalDbQueries: 0;
  targetIndexPattern: string;
  windowStart: string;
  windowEnd: string;
  durationMs: number;
  totalLogs: number;
  errorCount: number;
  errorRate: number;
  slaPercentage: number;
  severityBreakdown: SeverityCountMap;
  topErrorCodes: TopErrorItem[];
  serviceBreakdown: ServiceHealthItem[];
  hourlyTrend: HourlyTrendBucket[];
  emailNotificationSent: boolean;
}

export interface DailyReportItem {
  id: string;
  reportDate: string;
  totalLogs: number;
  errorRate: number;
  slaPercentage: number;
  reportFileUrl: string | null;
  summary: DailyReportSummary;
  createdAt: string;
}

export interface DailyReportsListResponse {
  total: number;
  items: DailyReportItem[];
}

export async function fetchDailyReportsApi(limit = 30): Promise<DailyReportsListResponse> {
  const { data } = await apiClient.get<DailyReportsListResponse>('/reports/daily', {
    params: { limit },
  });
  return data;
}

export async function generateDailyReportApi(date?: string): Promise<DailyReportItem> {
  const payload = date && date.trim().length > 0 ? { date: date.trim() } : {};
  const { data } = await apiClient.post<DailyReportItem>('/reports/generate', payload, {
    timeout: 60000,
  });
  return data;
}

export async function downloadDailyReportApi(
  id: string,
  format: 'pdf' | 'xlsx',
  reportDate: string,
): Promise<{ filename: string; sizeBytes: number }> {
  const response = await apiClient.get<Blob>(`/reports/${id}/export`, {
    params: { format },
    responseType: 'blob',
    timeout: 60000,
  });

  const contentDisposition = response.headers['content-disposition'] as string | undefined;
  let filename = `csla-daily-report-${reportDate.replace(/[^0-9-]/g, '')}.${format}`;
  if (contentDisposition) {
    const match = /filename="?([^";]+)"?/i.exec(contentDisposition);
    if (match?.[1]) {
      filename = match[1];
    }
  }

  const blob = response.data;
  const objectUrl = window.URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1500);
  }

  return {
    filename,
    sizeBytes: blob.size,
  };
}
