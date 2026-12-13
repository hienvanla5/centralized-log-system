import type { AlertChannelType, LogSeverity } from '@csla/shared';
import { apiClient } from './api-client';

export interface AlertRuleItem {
  id: string;
  ruleName: string;
  conditionExpr: string;
  severity: LogSeverity;
  threshold: number;
  windowSeconds: number;
  notifyChannel: AlertChannelType;
  isEnabled: boolean;
  createdAt: string;
  updatedAt: string;
  incidentCount?: number;
  hotReloadSubscribers?: number;
}

export interface AlertRulesListResponse {
  total: number;
  items: AlertRuleItem[];
}

export interface SaveAlertRulePayload {
  ruleName: string;
  conditionExpr: string;
  severity: LogSeverity;
  threshold: number;
  windowSeconds: number;
  notifyChannel: AlertChannelType;
  isEnabled: boolean;
}

export interface IlmPhaseSummary {
  phase: 'hot' | 'warm' | 'cold' | 'delete';
  label: string;
  minAge: string;
  ageWindow: string;
  codec: string;
  readOnly: boolean;
  actions: string[];
  description: string;
}

export interface IlmIndexSummary {
  index: string;
  tier: 'hot' | 'warm' | 'cold' | 'delete';
  docsCount: number;
  storeSizeBytes: number;
  codec: string;
  isReadOnly: boolean;
  ilmPolicy: string | null;
  ilmPhase: string | null;
}

export interface ColdCompressionResult {
  simulatedAt: string;
  sourceIndex: string;
  coldIndex: string;
  docsCompressed: number;
  avgRawDocBytes: number;
  rawPayloadBytes: number;
  hotStoreSizeBytes: number;
  coldStoreSizeBytes: number;
  compressionRatioVsRawPercent: number;
  compressionRatioVsHotPercent: number;
  codec: 'best_compression';
  isReadOnly: boolean;
  maxNumSegments: number;
  meetsTarget60Percent: boolean;
  durationMs: number;
}

export interface IlmStatusResponse {
  policyName: string;
  policyExists: boolean;
  deleteAfterDays: number;
  phases: IlmPhaseSummary[];
  indices: IlmIndexSummary[];
  totals: {
    indexCount: number;
    totalDocs: number;
    totalStoreSizeBytes: number;
  };
  lastColdSimulation: ColdCompressionResult | null;
}

export async function fetchAlertRulesApi(): Promise<AlertRulesListResponse> {
  const { data } = await apiClient.get<AlertRulesListResponse>('/alert-rules');
  return data;
}

export async function createAlertRuleApi(payload: SaveAlertRulePayload): Promise<AlertRuleItem> {
  const { data } = await apiClient.post<AlertRuleItem>('/alert-rules', payload);
  return data;
}

export async function updateAlertRuleApi(
  id: string,
  payload: Partial<SaveAlertRulePayload>,
): Promise<AlertRuleItem> {
  const { data } = await apiClient.put<AlertRuleItem>(`/alert-rules/${id}`, payload);
  return data;
}

export async function deleteAlertRuleApi(
  id: string,
): Promise<{ deleted: true; id: string; hotReloadSubscribers: number }> {
  const { data } = await apiClient.delete<{
    deleted: true;
    id: string;
    hotReloadSubscribers: number;
  }>(`/alert-rules/${id}`);
  return data;
}

export async function fetchIlmStatusApi(): Promise<IlmStatusResponse> {
  const { data } = await apiClient.get<IlmStatusResponse>('/ilm/status');
  return data;
}

export async function simulateIlmColdApi(options?: {
  sourceIndex?: string;
  maxDocs?: number;
}): Promise<ColdCompressionResult> {
  const { data } = await apiClient.post<ColdCompressionResult>(
    '/ilm/simulate-cold',
    options ?? {},
    { timeout: 60000 },
  );
  return data;
}
