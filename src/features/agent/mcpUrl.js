import { getApiBaseUrl } from '@/api/client'

export function getMcpUrl() {
  const base = getApiBaseUrl()
  if (base) {
    const withoutApi = base.replace(/\/+$/, '').replace(/\/api$/, '')
    return `${withoutApi}/mcp`
  }
  return `${window.location.origin}/mcp`
}
