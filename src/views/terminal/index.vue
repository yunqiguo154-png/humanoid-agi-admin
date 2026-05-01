<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { getErrorMessage } from '../../api/client'
import { streamApi } from '../../api/humanoid'
import type { StreamContextResponse, StreamSseMessage, StreamStatusResponse } from '../../api/types'

type MessageRole = 'user' | 'assistant' | 'system'

interface ChatMessage {
  role: MessageRole
  content: string
  time: string
}

const sessionId = ref('')
const question = ref('')
const messages = ref<ChatMessage[]>([])
const contextData = ref<StreamContextResponse | null>(null)
const statusData = ref<StreamStatusResponse | null>(null)
const creating = ref(false)
const streaming = ref(false)
const loadingContext = ref(false)

let eventSource: EventSource | null = null

function nowText() {
  return new Date().toLocaleTimeString()
}

function appendSystemMessage(content: string) {
  messages.value.push({
    role: 'system',
    content,
    time: nowText(),
  })
}

async function createSession() {
  closeStream()
  creating.value = true

  try {
    const data = await streamApi.createSession()
    sessionId.value = data.session_id
    contextData.value = null
    messages.value = []
    appendSystemMessage('新会话已创建')
  } catch (error) {
    ElMessage.error(getErrorMessage(error))
  } finally {
    creating.value = false
  }
}

async function ensureSession() {
  if (sessionId.value) {
    return sessionId.value
  }

  await createSession()
  return sessionId.value
}

function parseStreamPayload(raw: string) {
  if (raw === '[DONE]') {
    return { done: true, text: '' }
  }

  try {
    const parsed = JSON.parse(raw) as StreamSseMessage

    return {
      done: parsed.done === true,
      text: parsed.delta ?? '',
    }
  } catch {
    return { done: false, text: raw }
  }
}

async function sendQuestion() {
  const text = question.value.trim()

  if (!text || streaming.value) {
    return
  }

  const id = await ensureSession()

  if (!id) {
    return
  }

  messages.value.push({
    role: 'user',
    content: text,
    time: nowText(),
  })
  question.value = ''

  const assistantIndex =
    messages.value.push({
      role: 'assistant',
      content: '',
      time: nowText(),
    }) - 1

  streaming.value = true
  eventSource = new EventSource(streamApi.buildSseUrl(id, text))

  eventSource.onmessage = (event) => {
    const payload = parseStreamPayload(event.data)

    if (payload.done) {
      closeStream()
      return
    }

    messages.value[assistantIndex].content += payload.text
  }

  eventSource.onerror = () => {
    if (streaming.value) {
      ElMessage.error('连接中断，请检查后端服务')
    }

    closeStream()
  }
}

function closeStream() {
  if (eventSource) {
    eventSource.close()
    eventSource = null
  }

  streaming.value = false
}

async function loadContext() {
  if (!sessionId.value) {
    ElMessage.warning('请先创建会话')
    return
  }

  loadingContext.value = true

  try {
    contextData.value = await streamApi.getContext(sessionId.value)
    ElMessage.success('上下文已读取')
  } catch (error) {
    ElMessage.error(getErrorMessage(error))
  } finally {
    loadingContext.value = false
  }
}

async function closeSession() {
  closeStream()

  if (!sessionId.value) {
    return
  }

  try {
    await streamApi.closeSession(sessionId.value)
    appendSystemMessage('会话已关闭')
    sessionId.value = ''
    contextData.value = null
  } catch (error) {
    ElMessage.error(getErrorMessage(error))
  }
}

async function loadStatus() {
  try {
    statusData.value = await streamApi.getStatus()
  } catch {
    statusData.value = null
  }
}

function roleText(role: MessageRole) {
  const roleMap: Record<MessageRole, string> = {
    user: '用户',
    assistant: '助手',
    system: '系统',
  }

  return roleMap[role]
}

onMounted(loadStatus)

onBeforeUnmount(() => {
  closeStream()
})
</script>

<template>
  <div class="terminal-page">
    <div class="page-toolbar">
      <div>
        <h2>交互终端</h2>
        <p>用于和系统进行对话，查看流式回复效果。</p>
      </div>
      <div class="toolbar-actions">
        <el-button :loading="creating" @click="createSession">新建会话</el-button>
        <el-button :disabled="!sessionId" @click="closeSession">关闭会话</el-button>
      </div>
    </div>

    <el-row :gutter="16">
      <el-col :xs="24" :lg="16">
        <el-card shadow="never" class="terminal-card">
          <template #header>
            <div class="card-header">
              <span>对话窗口</span>
              <el-tag v-if="sessionId" effect="plain">会话已连接</el-tag>
              <el-tag v-else type="info" effect="plain">未创建会话</el-tag>
            </div>
          </template>

          <el-scrollbar class="message-list">
            <div v-if="messages.length === 0" class="empty-state">
              新建会话后输入问题，系统回复会显示在这里。
            </div>
            <div
              v-for="(message, index) in messages"
              :key="`${message.time}-${index}`"
              class="message-item"
              :class="`message-${message.role}`"
            >
              <div class="message-meta">
                <span>{{ roleText(message.role) }}</span>
                <span>{{ message.time }}</span>
              </div>
              <div class="message-content">
                {{ message.content || (message.role === 'assistant' && streaming ? '正在生成...' : '') }}
              </div>
            </div>
          </el-scrollbar>

          <div class="input-area">
            <el-input
              v-model="question"
              type="textarea"
              :rows="4"
              resize="none"
              placeholder="请输入问题"
              @keydown.ctrl.enter.prevent="sendQuestion"
            />
            <div class="input-actions">
              <el-button :disabled="!sessionId" :loading="loadingContext" @click="loadContext">
                读取上下文
              </el-button>
              <el-button v-if="streaming" type="warning" @click="closeStream">停止</el-button>
              <el-button v-else type="primary" :disabled="!question.trim()" @click="sendQuestion">
                发送
              </el-button>
            </div>
          </div>
        </el-card>
      </el-col>

      <el-col :xs="24" :lg="8">
        <el-card shadow="never" class="side-card">
          <template #header>会话状态</template>
          <div class="status-row">
            <span>服务状态</span>
            <strong>{{ statusData?.status === 'running' ? '运行中' : '未知' }}</strong>
          </div>
          <div class="status-row">
            <span>当前会话数</span>
            <strong>{{ statusData?.sessions ?? 0 }}</strong>
          </div>
          <div class="status-row">
            <span>上下文条数</span>
            <strong>{{ contextData?.messages.length ?? 0 }}</strong>
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<style scoped>
.terminal-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.page-toolbar,
.card-header,
.toolbar-actions,
.input-actions,
.status-row {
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

.terminal-card,
.side-card {
  border: none;
}

.message-list {
  height: 430px;
  padding-right: 8px;
}

.empty-state {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 380px;
  color: #9ca3af;
}

.message-item {
  max-width: 86%;
  margin-bottom: 14px;
  padding: 12px;
  border-radius: 8px;
  background: #f3f4f6;
}

.message-user {
  margin-left: auto;
  background: #ecf5ff;
}

.message-assistant {
  margin-right: auto;
  background: #f7f7f8;
}

.message-system {
  max-width: 100%;
  color: #6b7280;
  background: #fff7ed;
}

.message-meta {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 6px;
  color: #6b7280;
  font-size: 12px;
}

.message-content {
  color: #1f2937;
  line-height: 1.7;
  white-space: pre-wrap;
  word-break: break-word;
}

.input-area {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 16px;
}

.input-actions {
  justify-content: flex-end;
}

.status-row {
  padding: 12px 0;
  border-bottom: 1px solid #ebeef5;
}

.status-row:last-child {
  border-bottom: none;
}
</style>
