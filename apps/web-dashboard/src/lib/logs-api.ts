import type {
  LogSearchRequestDto,
  LogSearchResponseDto,
} from '@csla/shared';
import { apiClient } from './api-client';

export interface PaginatedLogSearchResponse extends LogSearchResponseDto {
  page: number;
  pageSize: number;
}

export interface LogFacetsResponse {
  hosts: string[];
  services: string[];
  severities: string[];
  errorCodes: string[];
}

export async function searchLogsApi(
  payload: LogSearchRequestDto,
): Promise<PaginatedLogSearchResponse> {
  const { data } = await apiClient.post<PaginatedLogSearchResponse>('/logs/search', payload);
  return data;
}

export async function fetchLogFacetsApi(): Promise<LogFacetsResponse> {
  const { data } = await apiClient.get<LogFacetsResponse>('/logs/facets');
  return data;
}
