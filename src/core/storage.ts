import config from '../../brief.json'
import type { State } from './types'

const meta = config
const key = meta.slug + ':workspace:v1'

function normalizeState(data: Partial<State> | null | undefined): State | undefined {
  if (!data || !Array.isArray(data.items) || !Array.isArray(data.runs) || !Array.isArray(data.handoffs)) return
  const role = ['operator', 'reviewer', 'reader'].includes(data.role as string) ? (data.role as State['role']) : 'operator'
  return {
    items: data.items,
    runs: data.runs,
    handoffs: data.handoffs,
    role,
    measurements: Array.isArray(data.measurements) ? data.measurements : [],
    batchEvents: Array.isArray(data.batchEvents) ? data.batchEvents : [],
  }
}

export function readState(): State | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null')
    return normalizeState(data)
  } catch {
    return undefined
  }
}

export function writeState(state: State) {
  try {
    localStorage.setItem(key, JSON.stringify(state))
    return ''
  } catch {
    return '浏览器无法保存本次更改，请释放存储空间后重试，或先导出交接凭证。'
  }
}
