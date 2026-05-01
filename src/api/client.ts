import axios, { type AxiosRequestConfig } from 'axios'

export const apiBaseURL = import.meta.env.VITE_API_BASE_URL || '/api'

const client = axios.create({
  baseURL: apiBaseURL,
  timeout: 20000,
})

export async function apiGet<T = unknown>(url: string, config?: AxiosRequestConfig) {
  const response = await client.get<T>(url, config)
  return response.data
}

export async function apiPost<T = unknown>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig,
) {
  const response = await client.post<T>(url, data, config)
  return response.data
}

export async function apiPut<T = unknown>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig,
) {
  const response = await client.put<T>(url, data, config)
  return response.data
}

export async function apiDelete<T = unknown>(url: string, config?: AxiosRequestConfig) {
  const response = await client.delete<T>(url, config)
  return response.data
}

export function getErrorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data

    if (typeof detail === 'string') {
      return detail
    }

    if (detail && typeof detail === 'object') {
      if ('detail' in detail) {
        return JSON.stringify(detail.detail)
      }

      if ('message' in detail) {
        return String(detail.message)
      }
    }

    return error.message
  }

  if (error instanceof Error) {
    return error.message
  }

  return String(error)
}
