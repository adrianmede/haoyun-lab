const cloud = require('wx-server-sdk')
const crypto = require('crypto')
const { LimitError, createUnlock, registerRequest, enforceLimits, verifyUnlock, consumeUnlock } = require('./guard')
const { callZhipu } = require('./model')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV, traceUser: true })

function resultError(error) {
  if (error instanceof LimitError) return { ok: false, error: { code: error.code, message: error.message, retryable: true } }
  console.error('tarotReading failed', error && error.message)
  return { ok: false, error: { code: error.code || 'FUNCTION_ERROR', message: error.code === 'MODEL_TIMEOUT' ? '模型响应超时，请稍后重试' : '暂时没有拿到解读，请稍后重试', retryable: true } }
}

function requestHash(event) { return crypto.createHash('sha256').update(JSON.stringify({ question: event.question || '', cards: event.cards || [], profile: event.profile || {} })).digest('hex') }

function fallbackDetail(event) {
  return { past: '过去的经验可以成为观察当下的线索。', present: '现在适合把注意力放回能控制的小事。', future: '未来可以通过一次小行动验证新的方向。', action: '先完成一件能验证方向的小事。', topic: event.question || '当前问题' }
}

async function buildDetail(event) {
  if (process.env.MOCK_MODE !== '0') return fallbackDetail(event)
  const output = await callZhipu({ system: '你是谨慎的娱乐塔罗解读助手。只输出 JSON，禁止医疗、保证发财、改命或确定性预测。字段为 past、present、future、action。', user: `问题：${event.question || '未提供'}\n牌面：${JSON.stringify(event.cards || [])}\n请给出简短、具体、可执行的娱乐性解读。` })
  return { past: String(output.past || ''), present: String(output.present || ''), future: String(output.future || ''), action: String(output.action || '') }
}

exports.main = async (event = {}) => {
  const { OPENID } = cloud.getWXContext()
  const action = event.action || 'summary'
  const requestId = event.requestId || `tarot-${Date.now()}-${Math.random().toString(36).slice(2)}`
  try {
    if (action === 'unlock') {
      const unlockToken = await createUnlock(OPENID, 'tarotReading', requestId)
      if (!unlockToken) return { ok: false, action, error: { code: 'SUMMARY_REQUIRED', message: '请先完成简版解读', retryable: false } }
      return { ok: true, action, requestId, unlockToken, mode: 'mock' }
    }
    if (action === 'detail') {
      const record = await verifyUnlock(OPENID, 'tarotReading', requestId, event.unlockToken)
      if (!record) return { ok: false, action, error: { code: 'UNLOCK_REQUIRED', message: '请先完成解锁或凭证已过期', retryable: false } }
      const detail = record.detail || fallbackDetail(event)
      await consumeUnlock(OPENID, 'tarotReading', requestId)
      return { ok: true, action, requestId, detail, disclaimer: '本内容仅供娱乐和自我观察' }
    }
    await enforceLimits(OPENID, 'tarotReading')
    let mode = process.env.MOCK_MODE === '0' ? 'provider-ready' : 'mock'
    const detail = await buildDetail(event).catch((error) => {
      console.warn('tarot model fallback', error && error.message)
      mode = 'fallback'
      return fallbackDetail(event)
    })
    await registerRequest(OPENID, 'tarotReading', requestId, requestHash(event), detail)
    return { ok: true, action: 'summary', requestId, summary: '先照顾好当下的感受，再从一个小行动开始。', preview: '你正在重新整理自己的优先顺序。', detailLocked: true, unlockRequired: true, disclaimer: '本内容仅供娱乐和自我观察', mode }
  } catch (error) { return resultError(error) }
}
