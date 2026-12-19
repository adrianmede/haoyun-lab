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

function tokenHash(value) {
  return crypto.createHash('sha256').update(value).digest('hex')
}

function expiryDate() {
  const ttl = Number(process.env.UNLOCK_TTL_MINUTES || 30)
  return new Date(Date.now() + (Number.isFinite(ttl) && ttl > 0 ? ttl : 30) * 60 * 1000)
}

function dayKey(date = new Date()) {
  return date.toISOString().slice(0, 10)
}

function minuteKey(date = new Date()) {
  return date.toISOString().slice(0, 16).replace(':', '')
}

const MISSING_DOCUMENT_CODES = new Set([
  'database_doc_not_exist',
  'database_collection_not_exist',
  'cloud.database.document.notexist',
  'cloud.database.collection.notexist',
  '-502005',
])

function isMissingDocumentError(error) {
  const codes = [error && error.errCode, error && error.code].filter(Boolean).map((value) => String(value).toLowerCase())
  if (codes.some((code) => MISSING_DOCUMENT_CODES.has(code))) return true
  const messages = [error && error.errMsg, error && error.message].filter(Boolean).join(' ')
  return /document\s+(not found|does not exist)/i.test(messages) || /collection\s+(not found|does not exist)/i.test(messages) || /文档不存在|集合不存在/.test(messages)
}

async function bump(transaction, collectionName, key, limit, metadata) {
  const ref = transaction.collection(collectionName).doc(hashId(key))
  let snapshot = null
  try {
    snapshot = await ref.get()
  } catch (error) {
    if (!isMissingDocumentError(error)) throw error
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
  const id = unlockId(openid, functionName, requestId)
  let existing
  try { existing = await db.collection('unlock_records').doc(id).get() } catch { existing = null }
  const record = existing && existing.data
  const expiredIssued = record && record.status === 'issued' && record.expiresAt && new Date(record.expiresAt).getTime() <= Date.now()
  if (!record || (record.status !== 'pending' && !expiredIssued)) return null
  const token = crypto.randomBytes(24).toString('hex')
  await db.collection('unlock_records').doc(id).update({ data: { tokenHash: tokenHash(token), status: 'issued', mode: 'mock', issuedAt: new Date(), expiresAt: expiryDate() } })
  return token
}

async function registerRequest(openid, functionName, requestId, requestHash, detail) {
  await db.collection('unlock_records').doc(unlockId(openid, functionName, requestId)).set({ data: { openid, functionName, requestId, requestHash, detail, status: 'pending', mode: 'mock', createdAt: new Date(), expiresAt: expiryDate() } })
}

async function verifyUnlock(openid, functionName, requestId, token) {
  if (!openid || !requestId || !token) return false
  try {
    const snapshot = await db.collection('unlock_records').doc(unlockId(openid, functionName, requestId)).get()
    const data = snapshot.data
    const retryMinutes = Number(process.env.UNLOCK_RETRY_MINUTES || 5)
    const retryableConsumed = data && data.status === 'consumed' && data.consumedAt && Date.now() - new Date(data.consumedAt).getTime() <= (Number.isFinite(retryMinutes) && retryMinutes > 0 ? retryMinutes : 5) * 60 * 1000
    if (!data || (data.status !== 'issued' && !retryableConsumed) || data.tokenHash !== tokenHash(token)) return false
    if (data.expiresAt && new Date(data.expiresAt).getTime() <= Date.now()) return false
    return data
  } catch {
    return false
  }
}

async function consumeUnlock(openid, functionName, requestId) {
  try {
    await db.collection('unlock_records').doc(unlockId(openid, functionName, requestId)).update({ data: { status: 'consumed', consumedAt: new Date() } })
  } catch (error) {
    console.warn('unlock consume failed', error && error.message)
  }
}

module.exports = { LimitError, dayKey, createUnlock, registerRequest, enforceLimits, verifyUnlock, consumeUnlock }
