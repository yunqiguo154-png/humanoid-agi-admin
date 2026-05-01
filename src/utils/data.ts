export type AnyRecord = Record<string, unknown>

export function isRecord(value: unknown): value is AnyRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function toArray(value: unknown, preferredKeys: string[] = []): unknown[] {
  if (Array.isArray(value)) {
    return value
  }

  if (!isRecord(value)) {
    return []
  }

  for (const key of preferredKeys) {
    const nested = value[key]

    if (Array.isArray(nested)) {
      return nested
    }
  }

  const fallbackKeys = ['data', 'items', 'results', 'tools', 'events', 'modules', 'memories', 'context', 'logs']

  for (const key of fallbackKeys) {
    const nested = value[key]

    if (Array.isArray(nested)) {
      return nested
    }
  }

  return Object.entries(value).map(([key, item]) => {
    if (isRecord(item)) {
      return { name: key, ...item }
    }

    return { name: key, value: item }
  })
}

export function getText(value: unknown, fallback = '-') {
  if (value === null || value === undefined || value === '') {
    return fallback
  }

  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }

  return JSON.stringify(value)
}

export function pickText(record: unknown, keys: string[], fallback = '-') {
  if (!isRecord(record)) {
    return fallback
  }

  for (const key of keys) {
    if (record[key] !== undefined && record[key] !== null && record[key] !== '') {
      return getText(record[key], fallback)
    }
  }

  return fallback
}

export function parseJsonObject(input: string) {
  const trimmed = input.trim()

  if (!trimmed) {
    return {}
  }

  const parsed = JSON.parse(trimmed)

  if (!isRecord(parsed)) {
    throw new Error('JSON 必须是对象')
  }

  return parsed
}
