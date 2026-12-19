const cloud = require('wx-server-sdk')
const crypto = require('crypto')
const { LimitError, createUnlock, registerRequest, enforceLimits, verifyUnlock, consumeUnlock } = require('./guard')
const { callZhipu } = require('./model')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV, traceUser: true })

function resultError(error) {
  if (error instanceof LimitError) return { ok: false, error: { code: error.code, message: error.message, retryable: true } }
  console.error('palmReading failed', error && error.message)
  return { ok: false, error: { code: error.code || 'FUNCTION_ERROR', message: error.code === 'MODEL_TIMEOUT' ? '模型响应超时，请稍后重试' : '识别失败，请重新拍摄', retryable: true } }
}

function fallbackDetail() { return { career: '事业线部分提示你关注长期积累。', love: '感情线部分适合练习表达需要。', life: '生命线部分只做娱乐观察，不代表健康和医疗结论。', preview: '这是一份娱乐性质的观察，不代表健康或人生结论。' } }

async function cleanupTemp(fileId) {
  if (!fileId || String(fileId).startsWith('mock://')) return
  try { await cloud.deleteFile({ fileList: [fileId] }) } catch (cleanupError) { console.warn('palm temp cleanup failed', cleanupError && cleanupError.message) }
}

async function buildDetail(fileId) {
  if (process.env.MOCK_MODE !== '0') return fallbackDetail()
  const urls = await cloud.getTempFileURL({ fileList: [fileId] })
  const imageUrl = urls.fileList && urls.fileList[0] && urls.fileList[0].tempFileURL
  if (!imageUrl) throw Object.assign(new Error('图片链接生成失败'), { code: 'IMAGE_URL_FAILED' })
  const output = await callZhipu(imageUrl)
  return { career: String(output.career || ''), love: String(output.love || ''), life: String(output.life || ''), preview: String(output.preview || '') }
}

exports.main = async (event = {}) => {
  const { OPENID } = cloud.getWXContext()
  const action = event.action || 'summary'
  const requestId = event.requestId || `palm-${Date.now()}-${Math.random().toString(36).slice(2)}`
  try {
    if (action === 'unlock') {
      const unlockToken = await createUnlock(OPENID, 'palmReading', requestId)
      if (!unlockToken) return { ok: false, action, error: { code: 'SUMMARY_REQUIRED', message: '请先完成简版识别', retryable: false } }
      return { ok: true, action, requestId, unlockToken, mode: 'mock' }
    }
    if (action === 'detail') {
      const record = await verifyUnlock(OPENID, 'palmReading', requestId, event.unlockToken)
      if (!record) return { ok: false, action, error: { code: 'UNLOCK_REQUIRED', message: '请先完成解锁或凭证已过期', retryable: false } }
      const lines = record.detail || fallbackDetail()
      await consumeUnlock(OPENID, 'palmReading', requestId)
      return { ok: true, action, requestId, lines, disclaimer: '本内容仅供娱乐和自我观察' }
    }
    await enforceLimits(OPENID, 'palmReading')
    let mode = process.env.MOCK_MODE === '0' ? 'provider-ready' : 'mock'
    const detail = await buildDetail(event.imageFileId).catch((error) => {
      console.warn('palm model fallback', error && error.message)
      mode = 'fallback'
      return fallbackDetail()
    })
    await registerRequest(OPENID, 'palmReading', requestId, crypto.createHash('sha256').update(String(event.imageFileId || requestId)).digest('hex'), detail)
    await cleanupTemp(event.imageFileId)
    return { ok: true, action: 'summary', requestId, summary: '图片已完成简版识别。', preview: detail.preview, detailLocked: true, unlockRequired: true, disclaimer: '本内容仅供娱乐和自我观察', mode }
  } catch (error) { await cleanupTemp(event.imageFileId); return resultError(error) }
}
