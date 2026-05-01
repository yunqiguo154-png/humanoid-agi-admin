<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import JsonBlock from '../../components/JsonBlock.vue'
import { getErrorMessage } from '../../api/client'
import { managementApi, memoryApi } from '../../api/humanoid'
import { parseJsonObject } from '../../utils/data'
import type {
  DialogRecord,
  EmotionResponse,
  LongTermMemoryRecord,
  ManagementMemoryResponse,
  MemoryStatusResponse,
  MemorySummaryResponse,
  SearchMemoriesResponse,
  ShortTermContextResponse,
  SnapshotResponse,
} from '../../api/types'

const loading = ref(false)
const saving = ref(false)
const searching = ref(false)
const managementMemory = ref<ManagementMemoryResponse | null>(null)
const statusData = ref<MemoryStatusResponse | null>(null)
const summaryData = ref<MemorySummaryResponse | null>(null)
const contextData = ref<ShortTermContextResponse | null>(null)
const emotionData = ref<EmotionResponse | null>(null)
const searchResult = ref<SearchMemoriesResponse | null>(null)
const saveResult = ref<LongTermMemoryRecord | null>(null)
const snapshotResult = ref<SnapshotResponse | null>(null)

const contextLimit = ref(20)
const clearScope = ref('short_term')
const snapshotName = ref(`snapshot-${new Date().toISOString().slice(0, 10)}`)

const searchForm = reactive({
  keywords: '',
  limit: 20,
})

const longTermForm = reactive({
  memoryType: 'dialog',
  content: '{\n  "text": ""\n}',
})

const dialogForm = reactive({
  role: 'user',
  text: '',
})

const contextRows = computed<DialogRecord[]>(() => contextData.value?.context ?? [])
const memoryStats = computed(() => [
  {
    label: '短期记忆',
    value: summaryData.value?.short_term_count ?? statusData.value?.short_term_count ?? 0,
    unit: '条',
  },
  {
    label: '长期记忆',
    value: summaryData.value?.long_term_count ?? statusData.value?.long_term_count ?? 0,
    unit: '条',
  },
  {
    label: '当前情绪',
    value: emotionData.value?.emotion ? formatEmotion(emotionData.value.emotion) : '未知',
    unit: '',
  },
])

async function loadMemory() {
  loading.value = true

  const results = await Promise.allSettled([
    managementApi.getMemory(),
    memoryApi.getStatus(),
    memoryApi.getSummary(),
    memoryApi.getShortTermContext(contextLimit.value),
    memoryApi.getEmotion(),
  ])

  const values = results.map((result) => {
    if (result.status === 'fulfilled') {
      return result.value
    }

    return null
  })

  managementMemory.value = values[0] as ManagementMemoryResponse | null
  statusData.value = values[1] as MemoryStatusResponse | null
  summaryData.value = values[2] as MemorySummaryResponse | null
  contextData.value = values[3] as ShortTermContextResponse | null
  emotionData.value = values[4] as EmotionResponse | null

  if (results.some((result) => result.status === 'rejected')) {
    ElMessage.warning('部分记忆数据加载失败，请确认后端服务状态')
  }

  loading.value = false
}

async function addDialog() {
  const text = dialogForm.text.trim()

  if (!text) {
    ElMessage.warning('请输入对话内容')
    return
  }

  try {
    await memoryApi.addDialog({
      role: dialogForm.role,
      text,
      metadata: {
        source: 'admin-console',
      },
    })
    dialogForm.text = ''
    ElMessage.success('已写入短期记忆')
    await loadMemory()
  } catch (error) {
    ElMessage.error(getErrorMessage(error))
  }
}

async function searchMemories() {
  const keywords = searchForm.keywords.trim()

  if (!keywords) {
    ElMessage.warning('请输入搜索关键词')
    return
  }

  searching.value = true

  try {
    searchResult.value = await memoryApi.search(keywords, searchForm.limit)
  } catch (error) {
    ElMessage.error(getErrorMessage(error))
  } finally {
    searching.value = false
  }
}

async function saveLongTerm() {
  saving.value = true

  try {
    const content = parseJsonObject(longTermForm.content)
    saveResult.value = await memoryApi.saveLongTerm(longTermForm.memoryType, content)
    ElMessage.success('长期记忆已保存')
  } catch (error) {
    ElMessage.error(getErrorMessage(error))
  } finally {
    saving.value = false
  }
}

async function saveSnapshot() {
  const name = snapshotName.value.trim()

  if (!name) {
    ElMessage.warning('请输入快照名称')
    return
  }

  try {
    snapshotResult.value = await memoryApi.saveSnapshot(name)
    ElMessage.success('记忆快照已保存')
  } catch (error) {
    ElMessage.error(getErrorMessage(error))
  }
}

async function clearMemory() {
  try {
    await ElMessageBox.confirm(`确认清空${formatClearScope(clearScope.value)}？`, '清空记忆', {
      type: 'warning',
      confirmButtonText: '确认',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }

  try {
    await managementApi.clearMemory(clearScope.value)
    ElMessage.success('记忆已清空')
    await loadMemory()
  } catch (error) {
    ElMessage.error(getErrorMessage(error))
  }
}

function formatRole(role: string) {
  const roleMap: Record<string, string> = {
    user: '用户',
    assistant: '助手',
    system: '系统',
  }

  return roleMap[role] ?? role
}

function formatEmotion(emotion: string) {
  const emotionMap: Record<string, string> = {
    neutral: '平静',
    happy: '愉悦',
    sad: '低落',
    angry: '愤怒',
    anxious: '焦虑',
  }

  return emotionMap[emotion] ?? emotion
}

function formatMemoryType(memoryType: string) {
  const memoryTypeMap: Record<string, string> = {
    dialog: '对话',
    thought: '思考',
    preference: '偏好',
    summary: '摘要',
    evolution: '演化',
    event: '事件',
  }

  return memoryTypeMap[memoryType] ?? memoryType
}

function formatClearScope(scope: string) {
  const scopeMap: Record<string, string> = {
    short_term: '短期记忆',
    long_term: '长期记忆',
    all: '全部记忆',
  }

  return scopeMap[scope] ?? scope
}

onMounted(loadMemory)
</script>

<template>
  <div class="memory-page">
    <div class="page-toolbar">
      <div>
        <h2>记忆中心</h2>
        <p>查看上下文、搜索记忆、写入长期记忆，并保存记忆快照。</p>
      </div>
      <el-button type="primary" :loading="loading" @click="loadMemory">刷新</el-button>
    </div>

    <el-row :gutter="16" class="stat-grid">
      <el-col v-for="item in memoryStats" :key="item.label" :xs="24" :sm="8">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">{{ item.label }}</div>
          <div class="stat-value">{{ item.value }}{{ item.unit }}</div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="16">
      <el-col :xs="24" :xl="14">
        <el-card shadow="never" class="panel-card">
          <template #header>
            <div class="card-header">
              <span>短期上下文</span>
              <div class="inline-actions">
                <el-input-number v-model="contextLimit" :min="1" :max="100" size="small" />
                <el-button size="small" :loading="loading" @click="loadMemory">读取</el-button>
              </div>
            </div>
          </template>
          <el-table v-loading="loading" :data="contextRows" height="360">
            <el-table-column label="角色" width="110">
              <template #default="{ row }">{{ formatRole(row.role) }}</template>
            </el-table-column>
            <el-table-column prop="text" label="内容" min-width="260" />
            <el-table-column prop="created_at" label="时间" width="220" />
          </el-table>
        </el-card>
      </el-col>

      <el-col :xs="24" :xl="10">
        <el-card shadow="never" class="panel-card">
          <template #header>写入短期对话</template>
          <el-form label-position="top">
            <el-form-item label="角色">
              <el-select v-model="dialogForm.role">
                <el-option label="用户" value="user" />
                <el-option label="助手" value="assistant" />
                <el-option label="系统" value="system" />
              </el-select>
            </el-form-item>
            <el-form-item label="内容">
              <el-input v-model="dialogForm.text" type="textarea" :rows="4" resize="none" />
            </el-form-item>
            <el-button type="primary" @click="addDialog">写入短期记忆</el-button>
          </el-form>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="16">
      <el-col :xs="24" :lg="12">
        <el-card shadow="never" class="panel-card">
          <template #header>搜索记忆</template>
          <el-form label-position="top">
            <el-form-item label="关键词">
              <el-input v-model="searchForm.keywords" placeholder="多个关键词用逗号分隔" />
            </el-form-item>
            <el-form-item label="返回数量">
              <el-input-number v-model="searchForm.limit" :min="1" :max="200" />
            </el-form-item>
            <el-button type="primary" :loading="searching" @click="searchMemories">搜索</el-button>
          </el-form>
          <div class="result-block">
            <JsonBlock :value="searchResult" empty-text="暂无搜索结果" />
          </div>
        </el-card>
      </el-col>

      <el-col :xs="24" :lg="12">
        <el-card shadow="never" class="panel-card">
          <template #header>保存长期记忆</template>
          <el-form label-position="top">
            <el-form-item label="记忆类型">
              <el-select v-model="longTermForm.memoryType">
                <el-option label="对话" value="dialog" />
                <el-option label="思考" value="thought" />
                <el-option label="偏好" value="preference" />
                <el-option label="摘要" value="summary" />
                <el-option label="演化" value="evolution" />
                <el-option label="事件" value="event" />
              </el-select>
            </el-form-item>
            <el-form-item label="记忆内容">
              <el-input v-model="longTermForm.content" type="textarea" :rows="7" resize="none" />
            </el-form-item>
            <el-button type="primary" :loading="saving" @click="saveLongTerm">
              保存{{ formatMemoryType(longTermForm.memoryType) }}记忆
            </el-button>
          </el-form>
          <div class="result-block">
            <JsonBlock :value="saveResult" empty-text="暂无保存结果" />
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="16">
      <el-col :xs="24" :lg="12">
        <el-card shadow="never" class="panel-card">
          <template #header>快照与清理</template>
          <div class="operation-row">
            <el-input v-model="snapshotName" placeholder="请输入快照名称" />
            <el-button @click="saveSnapshot">保存快照</el-button>
          </div>
          <div class="operation-row">
            <el-select v-model="clearScope">
              <el-option label="短期记忆" value="short_term" />
              <el-option label="长期记忆" value="long_term" />
              <el-option label="全部记忆" value="all" />
            </el-select>
            <el-button type="danger" @click="clearMemory">清空记忆</el-button>
          </div>
          <JsonBlock :value="snapshotResult" empty-text="暂无快照结果" />
        </el-card>
      </el-col>

      <el-col :xs="24" :lg="12">
        <el-card shadow="never" class="panel-card">
          <template #header>记忆模块摘要</template>
          <JsonBlock :value="managementMemory" empty-text="暂无摘要数据" />
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<style scoped>
.memory-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.page-toolbar,
.card-header,
.inline-actions,
.operation-row {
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

.result-block,
.operation-row + .operation-row {
  margin-top: 12px;
}

.operation-row {
  justify-content: flex-start;
  margin-bottom: 12px;
}
</style>
