const Fastify = require('fastify')
const cors = require('@fastify/cors')
const multipart = require('@fastify/multipart')
const crypto = require('crypto')
const { z } = require('zod')

const app = Fastify({ logger: process.env.LOG_LEVEL || 'info' })
const port = Number(process.env.PORT || 8787)
const userBuckets = new Map()
const globalBuckets = new Map()
const unlocks = new Map()

const config = {
  minuteLimit: Number(process.env.USER_MINUTE_AI_LIMIT || 5),
  dailyLimit: Number(process.env.USER_DAILY_AI_LIMIT || 30),
  globalDailyLimit: Number(process.env.GLOBAL_DAILY_AI_LIMIT || 1000),
}

const tarotInput = z.object({
  action: z.enum(['summary', 'unlock', 'detail']).default('summary'),
  requestId: z.string().min(1).max(120).optional(),
  unlockToken: z.string().min(1).max(200).optional(),
  question: z.string().max(120).optional(),
  cards: z.array(z.object({ position: z.string(), name: z.string(), orientation: z.string() })).max(3).optional(),
})

function dayKey() {
  return new Date().toISOString().slice(0, 10)
}

function minuteKey() {
  return new Date().toISOString().slice(0, 16)
}

function limit(bucket, key, max) {
  const current = bucket.get(key) || 0
  if (current >= max) return false
  bucket.set(key, current + 1)
  return true
}

function enforceLimit(identity) {
  const day = dayKey()
  const minute = minuteKey()
  const userMinuteKey = `${identity}:minute:${minute}`
  const userDayKey = `${identity}:day:${day}`
  const globalKey = `global:${day}`
  if (!limit(userBuckets, userMinuteKey, config.minuteLimit)) throw Object.assign(new Error('当前请求较多，请稍后再试'), { statusCode: 429, code: 'RATE_LIMITED' })
  if (!limit(userBuckets, userDayKey, config.dailyLimit)) throw Object.assign(new Error('今日请求次数已达上限，请明天再试'), { statusCode: 429, code: 'RATE_LIMITED' })
  if (!limit(globalBuckets, globalKey, config.globalDailyLimit)) throw Object.assign(new Error('今日服务额度已用完，请稍后再试'), { statusCode: 429, code: 'RATE_LIMITED' })
}

function issueUnlock(functionName, requestId, identity) {
  const token = crypto.randomBytes(24).toString('hex')
  unlocks.set(`${identity}:${functionName}:${requestId}`, { token, createdAt: Date.now() })
  return token
}

function verifyUnlock(functionName, requestId, identity, token) {
  const record = unlocks.get(`${identity}:${functionName}:${requestId}`)
  return Boolean(record && record.token === token)
}

function safeError(error) {
  return { ok: false, error: { code: error.code || 'FUNCTION_ERROR', message: error.message || '暂时无法完成请求', retryable: error.statusCode === 429 || !error.code } }
}

async function register() {
  await app.register(cors, { origin: true })
  await app.register(multipart, { limits: { fileSize: 2 * 1024 * 1024, files: 1 } })

  app.get('/api/health', async () => ({ ok: true, mode: 'mock', service: 'haoyun-lab-local-server' }))

  app.post('/api/ai/tarot-reading', async (request, reply) => {
    try {
      const input = tarotInput.parse(request.body || {})
      const identity = request.ip || 'local'
      const requestId = input.requestId || `tarot-${Date.now()}-${crypto.randomUUID()}`
      if (input.action === 'unlock') return { ok: true, action: 'unlock', requestId, unlockToken: issueUnlock('tarotReading', requestId, identity), mode: 'mock' }
      enforceLimit(identity)
      if (input.action === 'detail') {
        if (!verifyUnlock('tarotReading', requestId, identity, input.unlockToken)) return reply.code(403).send({ ok: false, error: { code: 'UNLOCK_REQUIRED', message: '请先完成解锁', retryable: false } })
        return { ok: true, action: 'detail', requestId, detail: { past: '过去的经验可以成为观察当下的线索。', present: '现在适合把注意力放回能控制的小事。', future: '未来可以通过一次小行动验证新的方向。' }, disclaimer: '本内容仅供娱乐和自我观察' }
      }
      return { ok: true, action: 'summary', requestId, summary: '先照顾好当下的感受，再从一个小行动开始。', preview: '你正在重新整理自己的优先顺序。', detailLocked: true, unlockRequired: true, disclaimer: '本内容仅供娱乐和自我观察', mode: 'mock' }
    } catch (error) {
      return reply.code(error.statusCode || 400).send(safeError(error))
    }
  })

  app.post('/api/ai/palm-reading', async (request, reply) => {
    try {
      const identity = request.ip || 'local'
      const fields = request.isMultipart() ? await request.parts() : []
      let action = 'summary'
      let requestId = `palm-${Date.now()}-${crypto.randomUUID()}`
      let unlockToken = ''
      for await (const part of fields) {
        if (part.type === 'file') {
          let bytes = 0
          for await (const chunk of part.file) bytes += chunk.length
          if (bytes === 0) throw Object.assign(new Error('图片为空，请重新拍摄'), { code: 'INVALID_IMAGE' })
        } else if (part.fieldname === 'action') action = part.value
        else if (part.fieldname === 'requestId') requestId = part.value
        else if (part.fieldname === 'unlockToken') unlockToken = part.value
      }
      if (action === 'unlock') return { ok: true, action: 'unlock', requestId, unlockToken: issueUnlock('palmReading', requestId, identity), mode: 'mock' }
      enforceLimit(identity)
      if (action === 'detail') {
        if (!verifyUnlock('palmReading', requestId, identity, unlockToken)) return reply.code(403).send({ ok: false, error: { code: 'UNLOCK_REQUIRED', message: '请先完成解锁', retryable: false } })
        return { ok: true, action: 'detail', requestId, lines: { career: '事业线部分提示你关注长期积累。', love: '感情线部分适合练习表达需要。', life: '生命线部分只做娱乐观察，不代表健康结论。' }, disclaimer: '本内容仅供娱乐和自我观察' }
      }
      return { ok: true, action: 'summary', requestId, summary: '图片已进入阶段一模拟识别流程。', preview: '掌纹特征将在后续模型接入后生成。', detailLocked: true, unlockRequired: true, disclaimer: '本内容仅供娱乐和自我观察', mode: 'mock' }
    } catch (error) {
      return reply.code(error.statusCode || 400).send(safeError(error))
    }
  })

  await app.listen({ port, host: process.env.HOST || '127.0.0.1' })
}

register().catch((error) => {
  app.log.error(error)
  process.exit(1)
})
