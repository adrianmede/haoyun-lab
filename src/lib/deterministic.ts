const hash = (value: string) => {
  let result = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index)
    result = Math.imul(result, 16777619)
  }
  return Math.abs(result >>> 0)
}

export function dailyFortune(date: string, userSeed: string, zodiac: string) {
  const seed = hash(`${date}:fortune:${userSeed}:${zodiac}`)
  const scores = [seed % 21 + 70, (seed >>> 4) % 21 + 70, (seed >>> 8) % 21 + 70, (seed >>> 12) % 21 + 70]
  return {
    scores: { overall: scores[0], love: scores[1], career: scores[2], money: scores[3] },
    luckyColor: ['雾紫', '月金', '深蓝', '莓红'][seed % 4],
    luckyNumber: (seed % 9) + 1,
    card: ['星星', '节制', '力量', '月亮', '太阳'][seed % 5],
    orientation: seed % 2 === 0 ? '正位' : '逆位',
    advice: ['给自己留一点缓冲，再做决定。', '把复杂的事拆成今天能完成的一小步。', '先倾听自己的真实感受。'][seed % 3],
  }
}

export function relationshipScore(first: string, second: string) {
  const pair = [first, second].sort().join('|')
  const value = hash(`relationship:${pair}`)
  return { score: 60 + (value % 36), key: pair }
}
