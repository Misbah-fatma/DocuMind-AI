import axios from 'axios'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api',
  withCredentials: true, // send the HttpOnly auth cookie
  timeout: 180_000,
})

let onUnauthorized: (() => void) | null = null

/** Registered by the app so a 401 anywhere signs the user out of the UI. */
export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url: string = error.config?.url ?? ''
    const isAuthCall = url.startsWith('/auth/')
    if (error.response?.status === 401 && !isAuthCall) onUnauthorized?.()
    return Promise.reject(error)
  },
)

export function getErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string; details?: { message: string }[] } | undefined
    if (data?.details?.length) return data.details[0].message
    if (data?.message) return data.message
    if (error.code === 'ERR_NETWORK') return 'Cannot reach the server. Check your connection and try again.'
    if (error.code === 'ECONNABORTED') return 'The request timed out. Please try again.'
    return error.message || fallback
  }
  if (error instanceof Error) return error.message
  return fallback
}
