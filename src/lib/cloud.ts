import Taro from '@tarojs/taro'

export function initCloud() {
  if (typeof wx !== 'undefined' && wx.cloud) {
    wx.cloud.init({
      env: CLOUD_ENV_ID || process.env.TARO_APP_CLOUD_ENV_ID || undefined,
      traceUser: true,
    })
  }
}

export async function callCloudFunction<T>(name: string, data: Record<string, unknown> = {}) {
  if (Taro.getEnv() === Taro.ENV_TYPE.WEAPP && typeof wx !== 'undefined' && wx.cloud) {
    const response = await wx.cloud.callFunction({ name, data })
    return response.result as T
  }

  return mockCloudFunction<T>(name, data)
}

async function mockCloudFunction<T>(name: string, data: Record<string, unknown>) {
  const action = data.action || 'summary'
  if (name === 'health') {
    return { ok: true, function: 'health', mode: 'mock' } as T
  }
  if (name === 'tarotReading') {
    if (action === 'unlock') return { ok: true, action: 'unlock', unlockToken: 'mock-tarot-token' } as T
    if (action === 'detail') {
      return {
        ok: true,
        action: 'detail',
        detail: { past: '过去的经验可以成为观察当下的线索。', present: '现在适合把注意力放回能控制的小事。', future: '未来可以通过一次小行动验证新的方向。' },
      } as T
    }
    return { ok: true, action: 'summary', summary: '先照顾好当下的感受，再从一个小行动开始。', preview: '你正在重新整理自己的优先顺序。', detailLocked: true, unlockRequired: true, requestId: 'mock-request' } as T
  }
  if (name === 'palmReading') {
    if (action === 'unlock') return { ok: true, action: 'unlock', unlockToken: 'mock-palm-token' } as T
    if (action === 'detail') {
      return { ok: true, action: 'detail', lines: { career: '事业线部分提示你关注长期积累。', love: '感情线部分适合练习表达需要。', life: '生命线部分只做娱乐观察，不代表健康结论。' } } as T
    }
    return { ok: true, action: 'summary', summary: '图片已进入阶段一模拟识别流程。', preview: '掌纹特征将在后续模型接入后生成。', detailLocked: true, unlockRequired: true, requestId: 'mock-request' } as T
  }
  throw new Error(`Unknown cloud function: ${name}`)
}
