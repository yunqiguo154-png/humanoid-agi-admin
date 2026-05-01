<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import JsonBlock from '../../components/JsonBlock.vue'
import { getErrorMessage } from '../../api/client'
import { toolsApi } from '../../api/humanoid'
import { parseJsonObject } from '../../utils/data'
import type {
  LoadedPluginsResponse,
  ToolCallResult,
  ToolEvent,
  ToolEventsResponse,
  ToolEventStatsResponse,
  ToolListResponse,
  ToolRecord,
  ToolStatusResponse,
} from '../../api/types'

const loading = ref(false)
const calling = ref(false)
const eventLoading = ref(false)
const sourceFilter = ref('')
const toolsData = ref<ToolListResponse | null>(null)
const statusData = ref<ToolStatusResponse | null>(null)
const pluginsData = ref<LoadedPluginsResponse | null>(null)
const eventsData = ref<ToolEventsResponse | null>(null)
const statsData = ref<ToolEventStatsResponse | null>(null)
const callResult = ref<ToolCallResult | null>(null)
const selectedTool = ref('')

const callForm = reactive({
  params: '{}',
})

const eventsFilter = reactive({
  limit: 50,
  toolName: '',
  success: '',
})

const toolRows = computed(() => toolsData.value?.tools ?? [])
const eventRows = computed(() => eventsData.value?.events ?? [])
const toolStats = computed(() => [
  {
    label: '工具总数',
    value: statusData.value?.total_tools ?? toolRows.value.length,
  },
  {
    label: '调用总数',
    value: statsData.value?.total ?? 0,
  },
  {
    label: '成功调用',
    value: statsData.value?.success ?? 0,
  },
])

async function loadTools() {
  loading.value = true

  const results = await Promise.allSettled([
    toolsApi.list(sourceFilter.value),
    toolsApi.getStatus(),
    toolsApi.getLoadedPlugins(),
    toolsApi.getEventStats(),
  ])

  const values = results.map((result) => {
    if (result.status === 'fulfilled') {
      return result.value
    }

    return null
  })

  toolsData.value = values[0] as ToolListResponse | null
  statusData.value = values[1] as ToolStatusResponse | null
  pluginsData.value = values[2] as LoadedPluginsResponse | null
  statsData.value = values[3] as ToolEventStatsResponse | null

  if (results.some((result) => result.status === 'rejected')) {
    ElMessage.warning('部分工具数据加载失败，请确认后端服务状态')
  }

  loading.value = false
}

async function loadEvents() {
  eventLoading.value = true

  try {
    eventsData.value = await toolsApi.getEvents({
      limit: eventsFilter.limit,
      tool_name: eventsFilter.toolName || undefined,
      success: eventsFilter.success === '' ? undefined : eventsFilter.success === 'true',
    })
  } catch (error) {
    ElMessage.error(getErrorMessage(error))
  } finally {
    eventLoading.value = false
  }
}

function selectTool(row: ToolRecord) {
  selectedTool.value = row.name
}

async function callTool(sync = true) {
  const toolName = selectedTool.value.trim()

  if (!toolName) {
    ElMessage.warning('请选择或输入工具名称')
    return
  }

  calling.value = true

  try {
    const params = parseJsonObject(callForm.params)
    callResult.value = sync
      ? await toolsApi.callSync(toolName, params)
      : await toolsApi.call(toolName, params)
    ElMessage.success('工具调用已提交')
    await loadEvents()
  } catch (error) {
    ElMessage.error(getErrorMessage(error))
  } finally {
    calling.value = false
  }
}

async function clearEvents() {
  try {
    await ElMessageBox.confirm('确认清空工具调用历史？', '清空历史', {
      type: 'warning',
      confirmButtonText: '确认',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }

  try {
    await toolsApi.clearEvents()
    ElMessage.success('工具调用历史已清空')
    await loadEvents()
  } catch (error) {
    ElMessage.error(getErrorMessage(error))
  }
}

function toolStatusType(row: ToolRecord) {
  if (['ok', 'success', 'ready', 'enabled', 'running'].includes(row.status)) {
    return 'success'
  }

  if (['failed', 'error', 'disabled', 'offline'].includes(row.status)) {
    return 'danger'
  }

  return 'info'
}

function eventStatusType(row: ToolEvent) {
  return row.success ? 'success' : 'danger'
}

function formatToolStatus(status: string) {
  const statusMap: Record<string, string> = {
    ready: '就绪',
    running: '运行中',
    enabled: '已启用',
    disabled: '已停用',
    failed: '失败',
    error: '异常',
    offline: '离线',
  }

  return statusMap[status] ?? status
}

function formatSource(source: string) {
  const sourceMap: Record<string, string> = {
    builtin: '内置',
    plugin: '插件',
    dynamic: '动态',
  }

  return sourceMap[source] ?? source
}

onMounted(() => {
  loadTools()
  loadEvents()
})
</script>

<template>
  <div class="tools-page">
    <div class="page-toolbar">
      <div>
        <h2>工具管理</h2>
        <p>查看可用工具、发起工具调用，并追踪调用历史。</p>
      </div>
      <el-button type="primary" :loading="loading" @click="loadTools">刷新工具</el-button>
    </div>

    <el-row :gutter="16" class="stat-grid">
      <el-col v-for="item in toolStats" :key="item.label" :xs="24" :sm="8">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">{{ item.label }}</div>
          <div class="stat-value">{{ item.value }}</div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="16">
      <el-col :xs="24" :xl="15">
        <el-card shadow="never" class="panel-card">
          <template #header>
            <div class="card-header">
              <span>工具列表</span>
              <div class="inline-actions">
                <el-select v-model="sourceFilter" placeholder="来源" clearable size="small">
                  <el-option label="内置" value="builtin" />
                  <el-option label="插件" value="plugin" />
                  <el-option label="动态" value="dynamic" />
                </el-select>
                <el-button size="small" :loading="loading" @click="loadTools">筛选</el-button>
              </div>
            </div>
          </template>
          <el-table
            v-loading="loading"
            :data="toolRows"
            height="430"
            highlight-current-row
            @row-click="selectTool"
          >
            <el-table-column prop="name" label="工具名称" min-width="170" />
            <el-table-column label="来源" width="110">
              <template #default="{ row }">{{ formatSource(row.source) }}</template>
            </el-table-column>
            <el-table-column label="状态" width="110">
              <template #default="{ row }">
                <el-tag :type="toolStatusType(row)" effect="plain">
                  {{ formatToolStatus(row.status) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="description" label="说明" min-width="260" />
          </el-table>
        </el-card>
      </el-col>

      <el-col :xs="24" :xl="9">
        <el-card shadow="never" class="panel-card">
          <template #header>调用工具</template>
          <el-form label-position="top">
            <el-form-item label="工具名称">
              <el-input v-model="selectedTool" placeholder="点击左侧工具或手动输入" />
            </el-form-item>
            <el-form-item label="调用参数">
              <el-input v-model="callForm.params" type="textarea" :rows="8" resize="none" />
            </el-form-item>
            <div class="inline-actions action-left">
              <el-button type="primary" :loading="calling" @click="callTool(true)">同步调用</el-button>
              <el-button :loading="calling" @click="callTool(false)">异步调用</el-button>
            </div>
          </el-form>
          <div class="result-block">
            <JsonBlock :value="callResult" empty-text="暂无调用结果" />
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="16">
      <el-col :xs="24" :lg="12">
        <el-card shadow="never" class="panel-card">
          <template #header>已加载插件</template>
          <JsonBlock :value="pluginsData" empty-text="暂无插件数据" />
        </el-card>
      </el-col>
      <el-col :xs="24" :lg="12">
        <el-card shadow="never" class="panel-card">
          <template #header>调用统计</template>
          <JsonBlock :value="statsData" empty-text="暂无统计数据" />
        </el-card>
      </el-col>
    </el-row>

    <el-card shadow="never" class="panel-card">
      <template #header>
        <div class="card-header">
          <span>调用历史</span>
          <div class="inline-actions">
            <el-input-number v-model="eventsFilter.limit" :min="1" :max="1000" size="small" />
            <el-input v-model="eventsFilter.toolName" placeholder="工具名称" size="small" clearable />
            <el-select v-model="eventsFilter.success" placeholder="调用结果" clearable size="small">
              <el-option label="成功" value="true" />
              <el-option label="失败" value="false" />
            </el-select>
            <el-button size="small" :loading="eventLoading" @click="loadEvents">查询</el-button>
            <el-button size="small" type="danger" @click="clearEvents">清空</el-button>
          </div>
        </div>
      </template>
      <el-table v-loading="eventLoading" :data="eventRows" height="360">
        <el-table-column prop="tool_name" label="工具名称" min-width="150" />
        <el-table-column label="结果" width="110">
          <template #default="{ row }">
            <el-tag :type="eventStatusType(row)" effect="plain">
              {{ row.success ? '成功' : '失败' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="duration_ms" label="耗时(ms)" width="130" />
        <el-table-column prop="timestamp" label="时间" width="220" />
        <el-table-column label="返回结果" min-width="260">
          <template #default="{ row }">
            {{ row.result.message }}
          </template>
        </el-table-column>
      </el-table>
    </el-card>
  </div>
</template>

<style scoped>
.tools-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.page-toolbar,
.card-header,
.inline-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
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
  font-size: 24px;
  font-weight: 700;
}

.action-left {
  justify-content: flex-start;
}

.result-block {
  margin-top: 12px;
}
</style>
