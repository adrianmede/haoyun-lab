const endpoint = process.env.ZHIPU_API_URL || 'https://open.bigmodel.cn/api/paas/v4/chat/completions'

function parseContent(content) {
  const text = String(content || '').replace(/^```json\s*/i, '').replace(/```$/i, '').trim()
  return JSON.parse(text)
}

async function callZhipu({ system, user, imageUrl }) {
  const key = process.env.ZHIPU_API_KEY
  if (!key) throw Object.assign(new Error('ZHIPU_API_KEY 未配置'), { code: 'MODEL_NOT_CONFIGURED' })
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), Number(process.env.ZHIPU_TIMEOUT_MS || 12000))
  try {
    const userContent = imageUrl ? [{ type: 'text', text: user }, { type: 'image_url', image_url: { url: imageUrl } }] : user
    const response = await fetch(endpoint, { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: imageUrl ? (process.env.ZHIPU_VISION_MODEL || 'glm-4.6v-flash') : (process.env.ZHIPU_TEXT_MODEL || 'glm-4-flash'), messages: [{ role: 'system', content: system }, { role: 'user', content: userContent }], temperature: 0.7, response_format: { type: 'json_object' } }), signal: controller.signal })
    if (!response.ok) throw Object.assign(new Error(`智谱接口返回 ${response.status}`), { code: 'MODEL_REQUEST_FAILED' })
    const payload = await response.json()
    return parseContent(payload.choices && payload.choices[0] && payload.choices[0].message && payload.choices[0].message.content)
  } catch (error) {
    if (error && error.name === 'AbortError') throw Object.assign(new Error('模型请求超时'), { code: 'MODEL_TIMEOUT' })
    throw error
  } finally { clearTimeout(timeout) }
}

module.exports = { callZhipu }
