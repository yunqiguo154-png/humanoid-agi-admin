const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const { randomUUID } = require('node:crypto')

const port = Number(process.env.PORT || 8000)
const defaultOpenApiPath = path.resolve(__dirname, '..', 'openapi.json')
const openApiPath = process.env.OPENAPI_PATH || defaultOpenApiPath

function loadOpenApiSpec() {
  try {
    return JSON.parse(fs.readFileSync(openApiPath, 'utf8'))
  } catch {
    return { paths: {} }
  }
}

const openApiSpec = loadOpenApiSpec()
const knownRoutes = Object.entries(openApiSpec.paths || {}).flatMap(([routePath, methods]) => {
  const keys = []
  const pattern = routePath.replace(/\{([^}]+)\}/g, (_, key) => {
    keys.push(key)
    return '([^/]+)'
  })

  return Object.keys(methods).map((method) => ({
    method: method.toUpperCase(),
    routePath,
    keys,
    regex: new RegExp(`^${pattern.replace(/\//g, '\\/')}/?$`),
  }))
})

const modules = [
  { name: 'info_process', status: 'running', description: 'Speech and image information processing' },
  { name: 'memory', status: 'running', description: 'Short-term and long-term memory manager' },
  { name: 'stream_thinking', status: 'running', description: 'SSE streaming thinking session service' },
  { name: 'attention', status: 'running', description: 'Attention scoring and task scheduling' },
  { name: 'tools', status: 'running', description: 'Tool registry and invocation manager' },
  { name: 'output', status: 'standby', description: 'Text, speech, mouse and keyboard output controller' },
  { name: 'security', status: 'running', description: 'Security validation and audit module' },
]

const tools = [
  { name: 'speech_recognize', source: 'builtin', status: 'ready', description: 'Recognize audio and return text' },
  { name: 'image_analyze', source: 'builtin', status: 'ready', description: 'Analyze images and UI elements' },
  { name: 'memory_search', source: 'builtin', status: 'ready', description: 'Search memory by keywords' },
  { name: 'mouse_click', source: 'builtin', status: 'ready', description: 'Click a screen coordinate or UI element' },
  { name: 'keyboard_type', source: 'builtin', status: 'ready', description: 'Type text through the output controller' },
]

const sessions = new Map()
const dialogs = [
  { role: 'system', text: 'Mock backend is ready.', created_at: new Date().toISOString() },
]
const longTermMemories = []
let toolEvents = []

function sendJson(res, statusCode, data) {
  const payload = JSON.stringify(data, null, 2)
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  })
  res.end(payload)
}

function sendText(res, statusCode, text, contentType = 'text/plain; charset=utf-8') {
  res.writeHead(statusCode, {
    'Content-Type': contentType,
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  })
  res.end(text)
}

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = []
    req.on('data', (chunk) => chunks.push(chunk))
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8')
      const contentType = req.headers['content-type'] || ''

      if (!raw) {
        resolve({})
        return
      }

      if (contentType.includes('application/x-www-form-urlencoded')) {
        resolve(Object.fromEntries(new URLSearchParams(raw)))
        return
      }

      try {
        resolve(JSON.parse(raw))
      } catch {
        resolve(raw)
      }
    })
  })
}

function matchOpenApiRoute(method, pathname) {
  return knownRoutes.find((route) => route.method === method && route.regex.test(pathname))
}

function queryObject(searchParams) {
  return Object.fromEntries(searchParams.entries())
}

function resourceSnapshot() {
  return {
    status: 'normal',
    cpu_percent: 18.6,
    memory_percent: 42.3,
    disk_percent: 31.8,
    active_models: 3,
    updated_at: new Date().toISOString(),
  }
}

function dashboardData() {
  return {
    success: true,
    system_health: 'healthy',
    resources: resourceSnapshot(),
    module_status: modules,
    perception: {
      status: 'idle',
      recent_events: 3,
    },
    alerts: {
      total: 0,
      critical: 0,
      warning: 0,
    },
  }
}

function sendSse(req, res, sessionId, question) {
  if (!sessions.has(sessionId)) {
    sessions.set(sessionId, { session_id: sessionId, messages: [] })
  }

  const answer = [
    'Mock backend received your question: ',
    question || 'empty question',
    '. ',
    'The real backend can replace this service when it is available.',
  ]

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    'Access-Control-Allow-Origin': '*',
  })

  let index = 0
  const timer = setInterval(() => {
    if (index < answer.length) {
      res.write(`data: ${JSON.stringify({ delta: answer[index] })}\n\n`)
      index += 1
      return
    }

    const session = sessions.get(sessionId)
    session.messages.push({ role: 'user', content: question, created_at: new Date().toISOString() })
    session.messages.push({ role: 'assistant', content: answer.join(''), created_at: new Date().toISOString() })
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`)
    clearInterval(timer)
    res.end()
  }, 220)

  req.on('close', () => clearInterval(timer))
}

async function routeRequest(req, res) {
  const requestUrl = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`)
  const pathname = decodeURIComponent(requestUrl.pathname)
  const method = req.method.toUpperCase()

  if (method === 'OPTIONS') {
    sendJson(res, 204, {})
    return
  }

  if (pathname === '/openapi.json' && method === 'GET') {
    sendJson(res, 200, openApiSpec)
    return
  }

  if ((pathname === '/' || pathname === '/health') && method === 'GET') {
    sendJson(res, 200, {
      success: true,
      status: 'healthy',
      service: 'Humanoid AGI mock backend',
      openapi: fs.existsSync(openApiPath) ? openApiPath : null,
      time: new Date().toISOString(),
    })
    return
  }

  if (pathname === '/management/dashboard' && method === 'GET') {
    sendJson(res, 200, dashboardData())
    return
  }

  if (pathname === '/management/health' && method === 'GET') {
    sendJson(res, 200, { success: true, status: 'healthy', modules_ok: modules.length })
    return
  }

  if (pathname === '/management/health/detailed' && method === 'GET') {
    sendJson(res, 200, { success: true, status: 'healthy', modules })
    return
  }

  if (pathname === '/management/modules' && method === 'GET') {
    sendJson(res, 200, { modules })
    return
  }

  if (pathname === '/management/modules/status' && method === 'GET') {
    sendJson(res, 200, { modules })
    return
  }

  if (pathname === '/management/resources' && method === 'GET') {
    sendJson(res, 200, resourceSnapshot())
    return
  }

  if (pathname === '/management/memory' && method === 'GET') {
    sendJson(res, 200, {
      short_term_count: dialogs.length,
      long_term_count: longTermMemories.length,
      latest_dialog: dialogs.at(-1) || null,
    })
    return
  }

  if (pathname === '/management/memory/clear' && method === 'POST') {
    const scope = requestUrl.searchParams.get('scope') || 'short_term'
    if (scope === 'short_term' || scope === 'all') {
      dialogs.length = 0
    }
    if (scope === 'long_term' || scope === 'all') {
      longTermMemories.length = 0
    }
    sendJson(res, 200, { success: true, scope })
    return
  }

  if (pathname === '/management/metrics/live' && method === 'GET') {
    sendJson(res, 200, {
      metrics: [
        { name: 'cpu_percent', value: 18.6, unit: '%' },
        { name: 'memory_percent', value: 42.3, unit: '%' },
        { name: 'active_sessions', value: sessions.size, unit: 'count' },
        { name: 'tool_calls', value: toolEvents.length, unit: 'count' },
      ],
    })
    return
  }

  if (pathname === '/management/alerts/summary' && method === 'GET') {
    sendJson(res, 200, { total: 0, critical: 0, warning: 0, info: 0 })
    return
  }

  if (pathname === '/management/alerts' && method === 'GET') {
    sendJson(res, 200, { alerts: [] })
    return
  }

  if (pathname === '/stream/session' && method === 'POST') {
    const sessionId = randomUUID()
    sessions.set(sessionId, { session_id: sessionId, messages: [] })
    sendJson(res, 200, { success: true, session_id: sessionId })
    return
  }

  const sseMatch = pathname.match(/^\/stream\/sse\/([^/]+)$/)
  if (sseMatch && (method === 'GET' || method === 'POST')) {
    sendSse(req, res, sseMatch[1], requestUrl.searchParams.get('question') || '')
    return
  }

  const streamContextMatch = pathname.match(/^\/stream\/(?:context|session)\/([^/]+)$/)
  if (streamContextMatch && method === 'GET') {
    const session = sessions.get(streamContextMatch[1])
    sendJson(res, 200, session || { session_id: streamContextMatch[1], messages: [] })
    return
  }

  if (streamContextMatch && method === 'DELETE') {
    sessions.delete(streamContextMatch[1])
    sendJson(res, 200, { success: true, session_id: streamContextMatch[1] })
    return
  }

  if (pathname === '/stream/status' && method === 'GET') {
    sendJson(res, 200, { success: true, status: 'running', sessions: sessions.size })
    return
  }

  if (pathname === '/memory/status' && method === 'GET') {
    sendJson(res, 200, { success: true, status: 'running', short_term_count: dialogs.length, long_term_count: longTermMemories.length })
    return
  }

  if (pathname === '/memory/summary' && method === 'GET') {
    sendJson(res, 200, {
      short_term_count: dialogs.length,
      long_term_count: longTermMemories.length,
      types: [...new Set(longTermMemories.map((item) => item.memory_type))],
    })
    return
  }

  if (pathname === '/memory/short-term/context' && method === 'GET') {
    const limit = Number(requestUrl.searchParams.get('limit') || 20)
    sendJson(res, 200, { context: dialogs.slice(-limit) })
    return
  }

  if (pathname === '/memory/short-term/dialog' && method === 'POST') {
    const body = await readBody(req)
    const record = {
      role: body.role || 'user',
      text: body.text || '',
      metadata: body.metadata || {},
      created_at: new Date().toISOString(),
    }
    dialogs.push(record)
    sendJson(res, 200, record)
    return
  }

  if (pathname === '/memory/short-term/emotion' && method === 'GET') {
    sendJson(res, 200, { emotion: 'neutral', intensity: 0.2, updated_at: new Date().toISOString() })
    return
  }

  if (pathname === '/memory/search' && method === 'GET') {
    const keywords = requestUrl.searchParams.get('keywords') || ''
    const limit = Number(requestUrl.searchParams.get('limit') || 20)
    const rows = [...dialogs, ...longTermMemories].filter((item) =>
      JSON.stringify(item).toLowerCase().includes(keywords.toLowerCase()),
    )
    sendJson(res, 200, { keywords, memories: rows.slice(0, limit) })
    return
  }

  if (pathname === '/memory/long-term' && method === 'POST') {
    const body = await readBody(req)
    const record = {
      id: randomUUID(),
      memory_type: body.memory_type || 'event',
      content: body.content || {},
      created_at: new Date().toISOString(),
    }
    longTermMemories.push(record)
    sendJson(res, 200, record)
    return
  }

  const longTermLoadMatch = pathname.match(/^\/memory\/long-term\/([^/]+)$/)
  if (longTermLoadMatch && method === 'GET') {
    const memoryType = longTermLoadMatch[1]
    const limit = Number(requestUrl.searchParams.get('limit') || 50)
    sendJson(res, 200, {
      memories: longTermMemories.filter((item) => item.memory_type === memoryType).slice(0, limit),
    })
    return
  }

  if (longTermLoadMatch && method === 'DELETE') {
    const memoryId = longTermLoadMatch[1]
    const before = longTermMemories.length
    for (let index = longTermMemories.length - 1; index >= 0; index -= 1) {
      if (longTermMemories[index].id === memoryId) {
        longTermMemories.splice(index, 1)
      }
    }
    sendJson(res, 200, { success: true, deleted: before - longTermMemories.length })
    return
  }

  if (pathname === '/memory/snapshot' && method === 'POST') {
    const body = await readBody(req)
    sendJson(res, 200, {
      success: true,
      snapshot_name: body.snapshot_name || 'snapshot',
      path: `mock://snapshots/${body.snapshot_name || 'snapshot'}.json`,
    })
    return
  }

  if ((pathname === '/tools' || pathname === '/tools/') && method === 'GET') {
    const source = requestUrl.searchParams.get('source')
    sendJson(res, 200, { tools: source ? tools.filter((tool) => tool.source === source) : tools })
    return
  }

  if (pathname === '/tools/status' && method === 'GET') {
    sendJson(res, 200, { success: true, status: 'running', total_tools: tools.length })
    return
  }

  if (pathname === '/tools/plugins/loaded' && method === 'GET') {
    sendJson(res, 200, { plugins: ['builtin'] })
    return
  }

  if (pathname === '/tools/events/stats' && method === 'GET') {
    const successCount = toolEvents.filter((event) => event.success).length
    sendJson(res, 200, {
      total: toolEvents.length,
      success: successCount,
      failure: toolEvents.length - successCount,
    })
    return
  }

  if (pathname === '/tools/events' && method === 'GET') {
    const limit = Number(requestUrl.searchParams.get('limit') || 50)
    const toolName = requestUrl.searchParams.get('tool_name')
    const success = requestUrl.searchParams.get('success')
    const rows = toolEvents.filter((event) => {
      if (toolName && event.tool_name !== toolName) return false
      if (success !== null && String(event.success) !== success) return false
      return true
    })
    sendJson(res, 200, { events: rows.slice(-limit).reverse() })
    return
  }

  if (pathname === '/tools/events' && method === 'DELETE') {
    toolEvents = []
    sendJson(res, 200, { success: true })
    return
  }

  if ((pathname === '/tools/call' || pathname === '/tools/call-sync') && method === 'POST') {
    const body = await readBody(req)
    const event = {
      id: randomUUID(),
      tool_name: body.tool_name || 'unknown',
      params: body.params || {},
      success: true,
      duration_ms: 32,
      result: { message: 'Mock tool call completed', echo: body.params || {} },
      timestamp: new Date().toISOString(),
    }
    toolEvents.push(event)
    sendJson(res, 200, event.result)
    return
  }

  if (pathname === '/tools/register' && method === 'POST') {
    const body = await readBody(req)
    const tool = {
      name: body.name || `tool_${tools.length + 1}`,
      source: 'dynamic',
      status: 'ready',
      description: body.description || '',
      params: body.params || {},
    }
    tools.push(tool)
    sendJson(res, 200, tool)
    return
  }

  const toolInfoMatch = pathname.match(/^\/tools\/(?:info\/)?([^/]+)$/)
  if (toolInfoMatch && method === 'GET') {
    const tool = tools.find((item) => item.name === toolInfoMatch[1])
    sendJson(res, tool ? 200 : 404, tool || { success: false, message: 'Tool not found' })
    return
  }

  if (pathname === '/resources/status' && method === 'GET') {
    sendJson(res, 200, { success: true, ...resourceSnapshot() })
    return
  }

  if (pathname === '/resources/system/snapshot' && method === 'GET') {
    sendJson(res, 200, resourceSnapshot())
    return
  }

  if (pathname === '/security/status' && method === 'GET') {
    sendJson(res, 200, { success: true, status: 'enabled', audit_count: 0 })
    return
  }

  const openApiRoute = matchOpenApiRoute(method, pathname)
  if (openApiRoute) {
    sendJson(res, 200, {
      success: true,
      mock: true,
      method,
      path: pathname,
      route: openApiRoute.routePath,
      query: queryObject(requestUrl.searchParams),
    })
    return
  }

  sendJson(res, 404, { success: false, message: 'Mock route not found', method, path: pathname })
}

const server = http.createServer((req, res) => {
  routeRequest(req, res).catch((error) => {
    sendJson(res, 500, { success: false, message: error.message })
  })
})

server.listen(port, '127.0.0.1', () => {
  console.log(`Humanoid AGI mock backend listening on http://127.0.0.1:${port}`)
  console.log(`OpenAPI source: ${fs.existsSync(openApiPath) ? openApiPath : 'not found'}`)
})
