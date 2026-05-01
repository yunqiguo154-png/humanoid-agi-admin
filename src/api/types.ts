export type JsonObject = Record<string, unknown>

export interface ApiSuccessResponse {
  success: boolean
}

export interface ModuleStatus {
  name: string
  status: string
  description: string
}

export interface ResourceSnapshot {
  status: string
  cpu_percent: number
  memory_percent: number
  disk_percent: number
  active_models: number
  updated_at: string
}

export interface AlertSummary {
  total: number
  critical: number
  warning: number
  info: number
}

export interface LiveMetric {
  name: string
  value: string | number | boolean
  unit: string
}

export interface DashboardResponse extends ApiSuccessResponse {
  system_health: string
  resources: ResourceSnapshot
  module_status: ModuleStatus[]
  perception: {
    status: string
    recent_events: number
  }
  alerts: {
    total: number
    critical: number
    warning: number
  }
}

export interface HealthResponse extends ApiSuccessResponse {
  status: string
  modules_ok?: number
  modules?: ModuleStatus[]
}

export interface ModulesStatusResponse {
  modules: ModuleStatus[]
}

export interface LiveMetricsResponse {
  metrics: LiveMetric[]
}

export interface DialogRecord {
  role: string
  text: string
  metadata?: JsonObject
  created_at: string
}

export interface ManagementMemoryResponse {
  short_term_count: number
  long_term_count: number
  latest_dialog: DialogRecord | null
}

export interface ClearMemoryResponse extends ApiSuccessResponse {
  scope: string
}

export interface StreamSessionResponse extends ApiSuccessResponse {
  session_id: string
}

export interface StreamMessage {
  role: string
  content: string
  created_at: string
}

export interface StreamContextResponse {
  session_id: string
  messages: StreamMessage[]
}

export interface StreamStatusResponse extends ApiSuccessResponse {
  status: string
  sessions: number
}

export interface StreamSseMessage {
  delta?: string
  done?: boolean
}

export interface MemoryStatusResponse extends ApiSuccessResponse {
  status: string
  short_term_count: number
  long_term_count: number
}

export interface MemorySummaryResponse {
  short_term_count: number
  long_term_count: number
  types: string[]
}

export interface ShortTermContextResponse {
  context: DialogRecord[]
}

export interface AddDialogRequest {
  role: string
  text: string
  metadata?: JsonObject
}

export interface EmotionResponse {
  emotion: string
  intensity: number
  updated_at: string
}

export interface LongTermMemoryRecord {
  id: string
  memory_type: string
  content: JsonObject
  created_at: string
}

export interface SaveLongTermRequest {
  memory_type: string
  content: JsonObject
}

export interface SearchMemoriesResponse {
  keywords: string
  memories: Array<DialogRecord | LongTermMemoryRecord>
}

export interface SnapshotResponse extends ApiSuccessResponse {
  snapshot_name: string
  path: string
}

export interface ToolRecord {
  name: string
  source: string
  status: string
  description: string
  params?: Record<string, string>
}

export interface ToolListResponse {
  tools: ToolRecord[]
}

export interface ToolStatusResponse extends ApiSuccessResponse {
  status: string
  total_tools: number
}

export interface LoadedPluginsResponse {
  plugins: string[]
}

export interface ToolCallRequest {
  tool_name: string
  params: JsonObject
}

export interface ToolCallResult {
  message: string
  echo: JsonObject
}

export interface ToolEvent {
  id: string
  tool_name: string
  params: JsonObject
  success: boolean
  duration_ms: number
  result: ToolCallResult
  timestamp: string
}

export interface ToolEventsResponse {
  events: ToolEvent[]
}

export interface ToolEventStatsResponse {
  total: number
  success: number
  failure: number
}

export interface RegisterToolRequest {
  name: string
  description: string
  params: Record<string, string>
}
