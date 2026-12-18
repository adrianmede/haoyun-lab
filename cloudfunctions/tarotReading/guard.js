const cloud = require('wx-server-sdk')
const crypto = require('crypto')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV, traceUser: true })
const db = cloud.database()

class LimitError extends Error {
  constructor(message) {
    super(message)
    this.code = 'RATE_LIMITED'
  }
}

function valueFromEnv(name, fallback) {
  const parsed = Number(process.env[name])
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

function hashId(value) {
  return crypto.createHash('sha1').update(value).digest('hex')
}

function dayKey(date = new Date()) {
  return date.toISOString().slice(0, 10)
}

function minuteKey(date = new Date()) {
  return date.toISOString().slice(0, 16).replace(':', '')
}

async function bump(transaction, collectionName, key, limit, metadata) {
  const ref = transaction.collection(collectionName).doc(hashId(key))
  let snapshot = null
  try {
    snapshot = await ref.get()
  } catch (error) {
    if (!String(error.errCode || error.message).includes('not exist')) throw error
  }

  const current = snapshot && snapshot.data ? Number(snapshot.data.count || 0) : 0
  if (current >= limit) throw new LimitError('当前请求较多，请稍后再试')

  const data = {
    ...metadata,
    count: current + 1,
    limit,
    updatedAt: new Date(),
  }
  if (snapshot && snapshot.data) return ref.update({ data })
  return ref.set({ data })
}

async function enforceLimits(openid, functionName) {
  const now = new Date()
  const day = dayKey(now)
  const minute = minuteKey(now)
  const minuteLimit = valueFromEnv('USER_MINUTE_AI_LIMIT', 5)
  const userDailyLimit = valueFromEnv('USER_DAILY_AI_LIMIT', 30)
  const globalDailyLimit = valueFromEnv('GLOBAL_DAILY_AI_LIMIT', 1000)
  const safeOpenid = openid || 'anonymous'

  await db.runTransaction(async (transaction) => {
    await bump(transaction, 'ai_rate_limits', `${functionName}:minute:${safeOpenid}:${minute}`, minuteLimit, { openid: safeOpenid, functionName, bucket: minute })
    await bump(transaction, 'ai_rate_limits', `${functionName}:user-day:${safeOpenid}:${day}`, userDailyLimit, { openid: safeOpenid, functionName, bucket: day })
    await bump(transaction, 'ai_rate_limits', `${functionName}:global-day:${day}`, globalDailyLimit, { openid: safeOpenid, functionName, bucket: day, scope: 'global' })
  })
}

function unlockId(openid, functionName, requestId) {
  return hashId(`${openid}:${functionName}:${requestId}`)
}

async function createUnlock(openid, functionName, requestId) {
  const token = crypto.randomBytes(24).toString('hex')
  const id = unlockId(openid, functionName, requestId)
  await db.collection('unlock_records').doc(id).set({ data: { openid, functionName, requestId, token, mode: 'mock', createdAt: new Date() } })
  return token
}

async function verifyUnlock(openid, functionName, requestId, token) {
  if (!openid || !requestId || !token) return false
  try {
    const snapshot = await db.collection('unlock_records').doc(unlockId(openid, functionName, requestId)).get()
    return Boolean(snapshot.data && snapshot.data.token === token)
  } catch {
    return false
  }
}

module.exports = { LimitError, dayKey, createUnlock, enforceLimits, verifyUnlock }
