const cloud = require('wx-server-sdk')
const { LimitError, createUnlock, enforceLimits, verifyUnlock } = require('./guard')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV, traceUser: true })

function resultError(error) {
  if (error instanceof LimitError) return { ok: false, error: { code: error.code, message: error.message, retryable: true } }
  console.error('tarotReading failed', error && error.message)
  return { ok: false, error: { code: 'FUNCTION_ERROR', message: '暂时没有拿到解读，请稍后重试', retryable: true } }
}

exports.main = async (event = {}) => {
  const { OPENID } = cloud.getWXContext()
  const action = event.action || 'summary'
  const requestId = event.requestId || `tarot-${Date.now()}-${Math.random().toString(36).slice(2)}`

  try {
    if (action === 'unlock') {
      const unlockToken = await createUnlock(OPENID, 'tarotReading', requestId)
      return { ok: true, action, requestId, unlockToken, mode: 'mock' }
    }

    await enforceLimits(OPENID, 'tarotReading')

    if (action === 'detail') {
      const valid = await verifyUnlock(OPENID, 'tarotReading', requestId, event.unlockToken)
      if (!valid) return { ok: false, error: { code: 'UNLOCK_REQUIRED', message: '请先完成解锁', retryable: false } }
      return {
        ok: true,
        action,
        requestId,
        detail: {
          past: '过去的经验可以成为观察当下的线索。',
          present: '现在适合把注意力放回能控制的小事。',
          future: '未来可以通过一次小行动验证新的方向。',
        },
        disclaimer: '本内容仅供娱乐和自我观察',
      }
    }

    return {
      ok: true,
      action: 'summary',
      requestId,
      summary: '先照顾好当下的感受，再从一个小行动开始。',
      preview: '你正在重新整理自己的优先顺序。',
      detailLocked: true,
      unlockRequired: true,
      disclaimer: '本内容仅供娱乐和自我观察',
      mode: 'mock',
    }
  } catch (error) {
    return resultError(error)
  }
}
