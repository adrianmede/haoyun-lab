import { describe, expect, it } from 'vitest'
import { dailyFortune, relationshipScore } from '../src/lib/deterministic'

describe('阶段一确定性结果', () => {
  it('同一天同一用户的今日结果保持不变', () => {
    const first = dailyFortune('2026-12-18', 'seed-a', '处女座')
    const second = dailyFortune('2026-12-18', 'seed-a', '处女座')
    expect(second).toEqual(first)
  })

  it('日期或用户种子变化会改变结果输入', () => {
    const today = dailyFortune('2026-12-18', 'seed-a', '处女座')
    const tomorrow = dailyFortune('2026-12-19', 'seed-a', '处女座')
    const otherUser = dailyFortune('2026-12-18', 'seed-b', '处女座')
    expect(tomorrow).not.toEqual(today)
    expect(otherUser).not.toEqual(today)
  })

  it('关系输入顺序不会改变契合度', () => {
    expect(relationshipScore('白羊座', '狮子座').score).toBe(relationshipScore('狮子座', '白羊座').score)
  })
})
