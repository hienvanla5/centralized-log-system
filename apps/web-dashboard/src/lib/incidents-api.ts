import type { IncidentStatus, IncidentSummaryDto } from '@csla/shared';
import { apiClient } from './api-client';

export interface IncidentItem extends IncidentSummaryDto {
  severity: string;
  notifyChannel: string;
  traceId: string | null;
  message: string | null;
  resolvedAt: string | null;
}

export interface PaginatedIncidentsResponse {
  total: number;
  page: number;
  pageSize: number;
  summary: {
    open: number;
    investigating: number;
    resolved: number;
    totalGroupedEvents: number;
  };
  items: IncidentItem[];
}

export interface FetchIncidentsParams {
  status?: IncidentStatus;
  search?: string;
  page?: number;
  pageSize?: number;
}

export async function fetchIncidentsApi(
  params: FetchIncidentsParams,
): Promise<PaginatedIncidentsResponse> {
  const { data } = await apiClient.get<PaginatedIncidentsResponse>('/incidents', { params });
  return data;
}

export async function updateIncidentStatusApi(
  id: string,
  status: IncidentStatus,
): Promise<IncidentItem> {
  const { data } = await apiClient.patch<IncidentItem>(`/incidents/${id}/status`, { status });
  return data;
}
