const endpoint = process.env.ZHIPU_API_URL || 'https://open.bigmodel.cn/api/paas/v4/chat/completions'

function parseContent(content) {
  const text = String(content || '').replace(/^```json\s*/i, '').replace(/```$/i, '').trim()
  return JSON.parse(text)
}

async function callZhipu(imageUrl) {
  const key = process.env.ZHIPU_API_KEY
  if (!key) throw Object.assign(new Error('ZHIPU_API_KEY 未配置'), { code: 'MODEL_NOT_CONFIGURED' })
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), Number(process.env.ZHIPU_TIMEOUT_MS || 15000))
  try {
    const response = await fetch(endpoint, { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: process.env.ZHIPU_VISION_MODEL || 'glm-4.6v-flash', messages: [{ role: 'system', content: '你是一个谨慎的娱乐手相解读助手。只输出 JSON，禁止健康、医疗、保证性预测。字段为 career、love、life、preview。' }, { role: 'user', content: [{ type: 'text', text: '请根据这张手掌照片给出娱乐性质的简短观察。' }, { type: 'image_url', image_url: { url: imageUrl } }] }], temperature: 0.5, response_format: { type: 'json_object' } }), signal: controller.signal })
    if (!response.ok) throw Object.assign(new Error(`智谱视觉接口返回 ${response.status}`), { code: 'MODEL_REQUEST_FAILED' })
    const payload = await response.json()
    return parseContent(payload.choices && payload.choices[0] && payload.choices[0].message && payload.choices[0].message.content)
  } catch (error) {
    if (error && error.name === 'AbortError') throw Object.assign(new Error('模型请求超时'), { code: 'MODEL_TIMEOUT' })
    throw error
  } finally { clearTimeout(timeout) }
}

module.exports = { callZhipu }
