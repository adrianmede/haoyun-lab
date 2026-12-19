const cloud = require('wx-server-sdk')
const { enforceLimits, LimitError } = require('./guard')
const { callZhipu } = require('./model')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV, traceUser: true })

function hash(value) {
  let result = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index)
    result = Math.imul(result, 16777619)
  }
  return Math.abs(result >>> 0)
}

function fallback(event) {
  if (event.kind === 'relationship') {
    const pair = [String(event.first || ''), String(event.second || '')].sort().join('|')
    return { score: 60 + (hash(`relationship:${pair}`) % 36), advice: '相处时先说清期待，再给彼此留出调整空间。' }
  }
  return { advice: '把复杂的事拆成今天能完成的一小步。', luckyColor: '月金', luckyNumber: 7, card: '节制', orientation: '正位' }
}

async function generate(event) {
  if (process.env.MOCK_MODE !== '0') return fallback(event)
  if (event.kind === 'relationship') {
    const output = await callZhipu({ system: '你是谨慎的娱乐关系分析助手。只输出 JSON，禁止确定性预测、改命、保证结果或医疗建议。字段为 score 和 advice。score 为 0 到 100 的整数。', user: `第一人星座：${event.first || ''}\n第二人星座：${event.second || ''}\n请给出简短、温和、可执行的娱乐性关系提示。` })
    return { score: Math.max(0, Math.min(100, Number(output.score) || 60)), advice: String(output.advice || '') }
  }
  const output = await callZhipu({ system: '你是谨慎的娱乐运势助手。只输出 JSON，禁止医疗、保证发财、改命或确定性预测。字段为 advice、luckyColor、luckyNumber、card、orientation。', user: `星座：${event.zodiac || ''}\n日期：${event.date || ''}\n请给出简短、温和、可执行的娱乐性提示。` })
  return { advice: String(output.advice || ''), luckyColor: String(output.luckyColor || '月金'), luckyNumber: Number(output.luckyNumber) || 7, card: String(output.card || '节制'), orientation: String(output.orientation || '正位') }
}

exports.main = async (event = {}) => {
  const { OPENID } = cloud.getWXContext()
  try {
    await enforceLimits(OPENID, 'textReading')
    const result = await generate(event)
    return { ok: true, kind: event.kind || 'fortune', result, mode: process.env.MOCK_MODE === '0' ? 'provider-ready' : 'mock' }
  } catch (error) {
    if (error instanceof LimitError) return { ok: false, error: { code: error.code, message: error.message, retryable: true } }
    console.error('textReading failed', error && error.message)
    return { ok: true, kind: event.kind || 'fortune', result: fallback(event), mode: 'fallback' }
  }
}
