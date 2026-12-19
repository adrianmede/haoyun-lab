import Taro from '@tarojs/taro'
import { relationshipScore } from './deterministic'

const mockRequests = new Map<string, { token: string; expiresAt: number }>()

export function initCloud() {
  if (typeof wx !== 'undefined' && wx.cloud) {
    wx.cloud.init({ env: CLOUD_ENV_ID || process.env.TARO_APP_CLOUD_ENV_ID || undefined, traceUser: true })
  }
}

export async function callCloudFunction<T>(name: string, data: Record<string, unknown> = {}) {
  if (Taro.getEnv() === Taro.ENV_TYPE.WEAPP && typeof wx !== 'undefined' && wx.cloud) {
    const response = await wx.cloud.callFunction({ name, data })
    return response.result as T
  }
  return mockCloudFunction<T>(name, data)
}

function issueMock(name: string, requestId: string) {
  const token = `mock-${name}-${Date.now()}-${Math.random().toString(36).slice(2)}`
  mockRequests.set(`${name}:${requestId}`, { token, expiresAt: Date.now() + 30 * 60 * 1000 })
  return token
}

async function mockCloudFunction<T>(name: string, data: Record<string, unknown>) {
  const action = data.action || 'summary'
  const requestId = String(data.requestId || `mock-${name}-${Date.now()}`)
  if (name === 'health') return { ok: true, function: 'health', mode: 'mock' } as T
  if (name === 'textReading') {
    return data.kind === 'relationship'
      ? { ok: true, kind: 'relationship', result: { score: relationshipScore(String(data.first || ''), String(data.second || '')).score, advice: '相处时先说清期待，再给彼此留出调整空间。' }, mode: 'mock' } as T
      : { ok: true, kind: 'fortune', result: { advice: '把复杂的事拆成今天能完成的一小步。', luckyColor: '月金', luckyNumber: 7, card: '节制', orientation: '正位' }, mode: 'mock' } as T
  }
  if (name !== 'tarotReading' && name !== 'palmReading') throw new Error(`Unknown cloud function: ${name}`)

  if (action === 'summary') {
    mockRequests.set(`${name}:${requestId}`, { token: '', expiresAt: Date.now() + 30 * 60 * 1000 })
    return name === 'tarotReading'
      ? { ok: true, action: 'summary', requestId, summary: '先照顾好当下的感受，再从一个小行动开始。', preview: 'H5 预览模式只展示摘要，详细内容由云函数生成。', detailLocked: true, unlockRequired: true, mode: 'mock' } as T
      : { ok: true, action: 'summary', requestId, summary: '图片已进入 H5 预览识别流程。', preview: 'H5 预览模式只展示摘要，详细内容由云函数生成。', detailLocked: true, unlockRequired: true, mode: 'mock' } as T
  }
  if (action === 'unlock') {
    const pending = mockRequests.get(`${name}:${requestId}`)
    if (!pending) return { ok: false, action, error: { code: 'SUMMARY_REQUIRED', message: '请先完成简版结果' } } as T
    return { ok: true, action, requestId, unlockToken: issueMock(name, requestId), mode: 'mock' } as T
  }
  const record = mockRequests.get(`${name}:${requestId}`)
  if (!record || !data.unlockToken || record.token !== data.unlockToken || record.expiresAt <= Date.now()) {
    return { ok: false, action: 'detail', error: { code: 'UNLOCK_REQUIRED', message: '请先完成解锁或凭证已过期' } } as T
  }
  return name === 'tarotReading'
    ? { ok: true, action: 'detail', requestId, detail: { past: 'H5 预览已解锁，真实云函数会在这里下发内容。', present: 'H5 预览已解锁，真实云函数会在这里下发内容。', future: 'H5 预览已解锁，真实云函数会在这里下发内容。' } } as T
    : { ok: true, action: 'detail', requestId, lines: { career: 'H5 预览已解锁。', love: 'H5 预览已解锁。', life: 'H5 预览已解锁。' } } as T
}
