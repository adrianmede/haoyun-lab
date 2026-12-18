const cloud = require('wx-server-sdk')
const { LimitError, createUnlock, enforceLimits, verifyUnlock } = require('./guard')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV, traceUser: true })

function resultError(error) {
  if (error instanceof LimitError) return { ok: false, error: { code: error.code, message: error.message, retryable: true } }
  console.error('palmReading failed', error && error.message)
  return { ok: false, error: { code: 'FUNCTION_ERROR', message: '识别失败，请重新拍摄', retryable: true } }
}

async function cleanupTemp(fileId) {
  if (!fileId || String(fileId).startsWith('mock://')) return
  try {
    await cloud.deleteFile({ fileList: [fileId] })
  } catch (cleanupError) {
    console.warn('palm temp cleanup failed', cleanupError && cleanupError.message)
  }
}

exports.main = async (event = {}) => {
  const { OPENID } = cloud.getWXContext()
  const action = event.action || 'summary'
  const requestId = event.requestId || `palm-${Date.now()}-${Math.random().toString(36).slice(2)}`

  try {
    if (action === 'unlock') {
      const unlockToken = await createUnlock(OPENID, 'palmReading', requestId)
      return { ok: true, action, requestId, unlockToken, mode: 'mock' }
    }

    await enforceLimits(OPENID, 'palmReading')

    if (action === 'detail') {
      const valid = await verifyUnlock(OPENID, 'palmReading', requestId, event.unlockToken)
      if (!valid) return { ok: false, error: { code: 'UNLOCK_REQUIRED', message: '请先完成解锁', retryable: false } }
      return {
        ok: true,
        action,
        requestId,
        lines: {
          career: '事业线部分提示你关注长期积累。',
          love: '感情线部分适合练习表达需要。',
          life: '生命线部分只做娱乐观察，不代表健康结论。',
        },
        disclaimer: '本内容仅供娱乐和自我观察',
      }
    }

    await cleanupTemp(event.imageFileId)

    return {
      ok: true,
      action: 'summary',
      requestId,
      summary: '图片已进入阶段一模拟识别流程。',
      preview: '掌纹特征将在后续模型接入后生成。',
      detailLocked: true,
      unlockRequired: true,
      disclaimer: '本内容仅供娱乐和自我观察',
      mode: 'mock',
    }
  } catch (error) {
    await cleanupTemp(event.imageFileId)
    return resultError(error)
  }
}
