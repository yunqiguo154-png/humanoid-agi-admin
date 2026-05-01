const fs = require('node:fs')
const path = require('node:path')

const projectRoot = path.resolve(__dirname, '..')
const defaultOpenApiPath = path.resolve(projectRoot, 'openapi.json')
const openApiPath = process.env.OPENAPI_PATH || defaultOpenApiPath
const apiFilePath = path.resolve(projectRoot, 'src', 'api', 'humanoid.ts')

const methodMap = {
  Get: 'GET',
  Post: 'POST',
  Put: 'PUT',
  Delete: 'DELETE',
}

function fail(message) {
  console.error(message)
  process.exitCode = 1
}

function normalizeEndpoint(endpoint) {
  return endpoint
    .replace(/^\$\{apiBaseURL\}/, '')
    .replace(/\$\{[^}]+\}/g, '{param}')
    .replace(/\?.*$/, '')
    .replace(/\/{2,}/g, '/')
}

function createRouteMatcher(openApiPathname) {
  const escaped = openApiPathname
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\\\{[^}]+\\\}/g, '[^/]+')

  return new RegExp(`^${escaped}/?$`)
}

function extractFrontendEndpoints(source) {
  const endpoints = []
  const callPattern =
    /api(Get|Post|Put|Delete)\s*(?:<[^>]+>)?\s*\(\s*(`(?:\\.|[^`])*`|'(?:\\.|[^'])*'|"(?:\\.|[^"])*")/g

  for (const match of source.matchAll(callPattern)) {
    const method = methodMap[match[1]]
    const literal = match[2]
    const endpoint = normalizeEndpoint(literal.slice(1, -1))

    endpoints.push({
      method,
      path: endpoint,
      source: match[0],
    })
  }

  if (source.includes('/stream/sse/')) {
    endpoints.push({
      method: 'GET',
      path: '/stream/sse/{param}',
      source: 'EventSource streamApi.buildSseUrl',
    })
  }

  return endpoints
}

if (!fs.existsSync(openApiPath)) {
  fail(`OpenAPI file not found: ${openApiPath}`)
  process.exit()
}

if (!fs.existsSync(apiFilePath)) {
  fail(`Frontend API file not found: ${apiFilePath}`)
  process.exit()
}

const spec = JSON.parse(fs.readFileSync(openApiPath, 'utf8'))
const apiSource = fs.readFileSync(apiFilePath, 'utf8')
const frontendEndpoints = extractFrontendEndpoints(apiSource)

const openApiRoutes = Object.entries(spec.paths || {}).flatMap(([pathname, methods]) =>
  Object.keys(methods).map((method) => ({
    method: method.toUpperCase(),
    path: pathname,
    matcher: createRouteMatcher(pathname),
  })),
)

const missing = frontendEndpoints.filter((endpoint) => {
  return !openApiRoutes.some(
    (route) => route.method === endpoint.method && route.matcher.test(endpoint.path),
  )
})

if (missing.length > 0) {
  console.error('Frontend API endpoints missing from OpenAPI contract:')
  for (const endpoint of missing) {
    console.error(`- ${endpoint.method} ${endpoint.path}`)
  }
  process.exit(1)
}

console.log(
  `OpenAPI contract check passed: ${frontendEndpoints.length} frontend endpoints match ${openApiRoutes.length} OpenAPI operations.`,
)
