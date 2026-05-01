<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { getErrorMessage } from '../../api/client'
import { managementApi } from '../../api/humanoid'
import type {
  AlertSummary,
  DashboardResponse,
  HealthResponse,
  LiveMetricsResponse,
  ModuleStatus,
  ModulesStatusResponse,
  ResourceSnapshot,
} from '../../api/types'

const loading = ref(false)
const loadError = ref('')
const dashboard = ref<DashboardResponse | null>(null)
const health = ref<HealthResponse | null>(null)
const modules = ref<ModulesStatusResponse | null>(null)
const resources = ref<ResourceSnapshot | null>(null)
const alerts = ref<AlertSummary | null>(null)
const metrics = ref<LiveMetricsResponse | null>(null)

const moduleRows = computed(() => modules.value?.modules ?? dashboard.value?.module_status ?? [])
const metricRows = computed(() => metrics.value?.metrics ?? [])

const statCards = computed(() => [
  {
    label: '系统健康',
    value: formatStatus(health.value?.status ?? dashboard.value?.system_health ?? 'unknown'),
    desc: '核心服务运行状态',
  },
  {
    label: '模块数量',
    value: `${moduleRows.value.length} 个`,
    desc: '当前纳入监控的模块',
  },
  {
    label: '资源状态',
    value: formatStatus(resources.value?.status ?? 'unknown'),
    desc: '主机资源综合状态',
  },
  {
    label: '告警总数',
    value: `${alerts.value?.total ?? dashboard.value?.alerts.total ?? 0} 条`,
    desc: '当前系统告警数量',
  },
])

async function loadDashboard() {
  loading.value = true
  loadError.value = ''

  const results = await Promise.allSettled([
    managementApi.getDashboard(),
    managementApi.getHealth(),
    managementApi.getModulesStatus(),
    managementApi.getResources(),
    managementApi.getAlertSummary(),
    managementApi.getLiveMetrics(),
  ])

  const errors: string[] = []
  const values = results.map((result) => {
    if (result.status === 'fulfilled') {
      return result.value
    }

    errors.push(getErrorMessage(result.reason))
    return null
  })

  dashboard.value = values[0] as DashboardResponse | null
  health.value = values[1] as HealthResponse | null
  modules.value = values[2] as ModulesStatusResponse | null
  resources.value = values[3] as ResourceSnapshot | null
  alerts.value = values[4] as AlertSummary | null
  metrics.value = values[5] as LiveMetricsResponse | null

  if (errors.length > 0) {
    loadError.value = errors.join('\n')
    ElMessage.warning('部分数据加载失败，请确认后端服务已启动')
  }

  loading.value = false
}

function moduleStatusType(row: ModuleStatus) {
  if (['ok', 'healthy', 'running', 'active', 'online', 'normal'].includes(row.status)) {
    return 'success'
  }

  if (['warning', 'degraded', 'busy'].includes(row.status)) {
    return 'warning'
  }

  if (['error', 'failed', 'offline', 'down'].includes(row.status)) {
    return 'danger'
  }

  return 'info'
}

function formatStatus(status: string) {
  const statusMap: Record<string, string> = {
    healthy: '健康',
    normal: '正常',
    running: '运行中',
    active: '活跃',
    online: '在线',
    standby: '待命',
    ready: '就绪',
    warning: '告警',
    degraded: '降级',
    busy: '繁忙',
    error: '异常',
    failed: '失败',
    offline: '离线',
    down: '停止',
    unknown: '未知',
  }

  return statusMap[status] ?? status
}

function formatMetricValue(value: string | number | boolean, unit: string) {
  return `${value}${unit === 'count' ? '' : unit}`
}

onMounted(loadDashboard)
</script>

<template>
  <div class="dashboard-page">
    <div class="page-toolbar">
      <div>
        <h2>系统总览</h2>
        <p>查看系统健康、模块运行、资源占用和实时指标。</p>
      </div>
      <el-button type="primary" :loading="loading" @click="loadDashboard">刷新</el-button>
    </div>

    <el-alert
      v-if="loadError"
      class="page-alert"
      type="warning"
      show-icon
      :closable="false"
      title="数据加载失败"
      :description="loadError"
    />

    <el-row :gutter="16" class="stat-grid">
      <el-col v-for="card in statCards" :key="card.label" :xs="24" :sm="12" :lg="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">{{ card.label }}</div>
          <div class="stat-value">{{ card.value }}</div>
          <div class="stat-desc">{{ card.desc }}</div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="16">
      <el-col :xs="24" :lg="14">
        <el-card shadow="never" class="panel-card">
          <template #header>
            <div class="card-header">
              <span>模块状态</span>
              <el-tag size="small" effect="plain">{{ moduleRows.length }} 个模块</el-tag>
            </div>
          </template>
          <el-table v-loading="loading" :data="moduleRows" height="360">
            <el-table-column prop="name" label="模块名称" min-width="160" />
            <el-table-column label="运行状态" width="120">
              <template #default="{ row }">
                <el-tag :type="moduleStatusType(row)" effect="plain">
                  {{ formatStatus(row.status) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="description" label="说明" min-width="240" />
          </el-table>
        </el-card>
      </el-col>

      <el-col :xs="24" :lg="10">
        <el-card shadow="never" class="panel-card">
          <template #header>
            <div class="card-header">
              <span>实时指标</span>
              <el-tag size="small" effect="plain">{{ metricRows.length }} 项</el-tag>
            </div>
          </template>
          <el-table v-loading="loading" :data="metricRows" height="360">
            <el-table-column prop="name" label="指标名称" min-width="160" />
            <el-table-column label="当前值" min-width="100">
              <template #default="{ row }">
                {{ formatMetricValue(row.value, row.unit) }}
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<style scoped>
.dashboard-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.page-toolbar,
.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.page-toolbar h2 {
  margin: 0;
  color: #1f2937;
  font-size: 22px;
}

.page-toolbar p {
  margin: 6px 0 0;
  color: #6b7280;
}

.page-alert {
  white-space: pre-line;
}

.stat-grid {
  row-gap: 16px;
}

.stat-card,
.panel-card {
  border: none;
}

.stat-label {
  color: #6b7280;
  font-size: 13px;
}

.stat-value {
  margin-top: 10px;
  color: #111827;
  font-size: 26px;
  font-weight: 700;
  line-height: 1.2;
  word-break: break-word;
}

.stat-desc {
  margin-top: 8px;
  color: #9ca3af;
  font-size: 12px;
}
</style>
