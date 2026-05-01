import { apiBaseURL, apiDelete, apiGet, apiPost } from './client'
import type {
  AddDialogRequest,
  AlertSummary,
  ApiSuccessResponse,
  ClearMemoryResponse,
  DashboardResponse,
  DialogRecord,
  EmotionResponse,
  HealthResponse,
  JsonObject,
  LiveMetricsResponse,
  LoadedPluginsResponse,
  LongTermMemoryRecord,
  ManagementMemoryResponse,
  MemoryStatusResponse,
  MemorySummaryResponse,
  ModulesStatusResponse,
  RegisterToolRequest,
  ResourceSnapshot,
  SaveLongTermRequest,
  SearchMemoriesResponse,
  ShortTermContextResponse,
  SnapshotResponse,
  StreamContextResponse,
  StreamSessionResponse,
  StreamStatusResponse,
  ToolCallRequest,
  ToolCallResult,
  ToolEventStatsResponse,
  ToolEventsResponse,
  ToolListResponse,
  ToolRecord,
  ToolStatusResponse,
} from './types'

export type AnyRecord = JsonObject

export const managementApi = {
  getDashboard: () => apiGet<DashboardResponse>('/management/dashboard'),
  getSystem: () => apiGet('/management/system'),
  getProcess: () => apiGet('/management/system/process'),
  getModules: () => apiGet('/management/modules'),
  getModulesStatus: () => apiGet<ModulesStatusResponse>('/management/modules/status'),
  refreshModule: (moduleName: string) =>
    apiPost<ApiSuccessResponse>(`/management/modules/${encodeURIComponent(moduleName)}/refresh`),
  getMemory: () => apiGet<ManagementMemoryResponse>('/management/memory'),
  clearMemory: (scope: string) =>
    apiPost<ClearMemoryResponse>('/management/memory/clear', undefined, { params: { scope } }),
  getResources: () => apiGet<ResourceSnapshot>('/management/resources'),
  getHealth: () => apiGet<HealthResponse>('/management/health'),
  getDetailedHealth: () => apiGet<HealthResponse>('/management/health/detailed'),
  getLiveMetrics: () => apiGet<LiveMetricsResponse>('/management/metrics/live'),
  getAlerts: (params?: AnyRecord) => apiGet('/management/alerts', { params }),
  getAlertSummary: () => apiGet<AlertSummary>('/management/alerts/summary'),
}

export const streamApi = {
  createSession: () => apiPost<StreamSessionResponse>('/stream/session'),
  getContext: (sessionId: string) =>
    apiGet<StreamContextResponse>(`/stream/context/${encodeURIComponent(sessionId)}`),
  closeSession: (sessionId: string) =>
    apiDelete<ApiSuccessResponse>(`/stream/session/${encodeURIComponent(sessionId)}`),
  getStatus: () => apiGet<StreamStatusResponse>('/stream/status'),
  buildSseUrl: (sessionId: string, question: string) => {
    const params = new URLSearchParams({ question })
    return `${apiBaseURL}/stream/sse/${encodeURIComponent(sessionId)}?${params.toString()}`
  },
}

export const memoryApi = {
  getStatus: () => apiGet<MemoryStatusResponse>('/memory/status'),
  getSummary: () => apiGet<MemorySummaryResponse>('/memory/summary'),
  getShortTermContext: (limit = 20) =>
    apiGet<ShortTermContextResponse>('/memory/short-term/context', { params: { limit } }),
  addDialog: (request: AddDialogRequest) =>
    apiPost<DialogRecord>('/memory/short-term/dialog', request),
  getEmotion: () => apiGet<EmotionResponse>('/memory/short-term/emotion'),
  search: (keywords: string, limit = 20) =>
    apiGet<SearchMemoriesResponse>('/memory/search', { params: { keywords, limit } }),
  saveLongTerm: (memoryType: string, content: AnyRecord) => {
    const request: SaveLongTermRequest = {
      memory_type: memoryType,
      content,
    }

    return apiPost<LongTermMemoryRecord>('/memory/long-term', request)
  },
  loadLongTerm: (memoryType: string, limit = 50) =>
    apiGet<{ memories: LongTermMemoryRecord[] }>(`/memory/long-term/${encodeURIComponent(memoryType)}`, {
      params: { limit },
    }),
  deleteLongTerm: (memoryId: string, memoryType?: string) =>
    apiDelete<ApiSuccessResponse>(`/memory/long-term/${encodeURIComponent(memoryId)}`, {
      params: { memory_type: memoryType },
    }),
  saveSnapshot: (snapshotName: string) =>
    apiPost<SnapshotResponse>('/memory/snapshot', { snapshot_name: snapshotName }),
}

export const toolsApi = {
  list: (source?: string) =>
    apiGet<ToolListResponse>('/tools/', { params: { source: source || undefined } }),
  getStatus: () => apiGet<ToolStatusResponse>('/tools/status'),
  call: (toolName: string, params: AnyRecord) => {
    const request: ToolCallRequest = {
      tool_name: toolName,
      params,
    }

    return apiPost<ToolCallResult>('/tools/call', request)
  },
  callSync: (toolName: string, params: AnyRecord) => {
    const request: ToolCallRequest = {
      tool_name: toolName,
      params,
    }

    return apiPost<ToolCallResult>('/tools/call-sync', request)
  },
  getEvents: (params?: AnyRecord) => apiGet<ToolEventsResponse>('/tools/events', { params }),
  clearEvents: () => apiDelete<ApiSuccessResponse>('/tools/events'),
  getEventStats: () => apiGet<ToolEventStatsResponse>('/tools/events/stats'),
  register: (request: RegisterToolRequest) => apiPost<ToolRecord>('/tools/register', request),
  getLoadedPlugins: () => apiGet<LoadedPluginsResponse>('/tools/plugins/loaded'),
  getInfo: (toolName: string) =>
    apiGet<ToolRecord>(`/tools/info/${encodeURIComponent(toolName)}`),
}

export const securityApi = {
  getStatus: () => apiGet('/security/status'),
  getAuditLogs: (limit = 50) => apiGet('/security/audit', { params: { limit } }),
  setSwitch: (level: string, enable: boolean) =>
    apiPost('/security/switch', undefined, { params: { level, enable } }),
}

export const resourcesApi = {
  getStatus: () => apiGet('/resources/status'),
  getSnapshot: () => apiGet('/resources/system/snapshot'),
  getHistory: (limit = 10) => apiGet('/resources/history', { params: { limit } }),
  startMonitoring: (interval = 5) => apiPost('/resources/monitoring/start', interval),
  stopMonitoring: () => apiPost('/resources/monitoring/stop'),
}
