import Taro from '@tarojs/taro'

export type Profile = {
  birthday: string
  zodiac: string
  birthTime?: string
  gender?: string
}

export type QuestionHistory = {
  id: string
  createdAt: string
  question: string
  summary: string
}

const KEYS = {
  profile: 'fortune_profile_v1',
  seed: 'fortune_user_seed_v1',
  history: 'fortune_question_history_v1',
  usage: 'fortune_daily_usage_v1',
  unlocks: 'fortune_unlocks_v1',
} as const

function read<T>(key: string, fallback: T): T {
  try {
    return (Taro.getStorageSync(key) as T) || fallback
  } catch {
    return fallback
  }
}

export function getProfile() {
  return read<Profile | null>(KEYS.profile, null)
}

export function saveProfile(profile: Profile) {
  Taro.setStorageSync(KEYS.profile, profile)
}

export function deleteProfile() {
  Taro.removeStorageSync(KEYS.profile)
}

export function getUserSeed() {
  const existing = read<string>(KEYS.seed, '')
  if (existing) return existing
  const seed = `seed-${Date.now()}-${Math.random().toString(36).slice(2)}`
  Taro.setStorageSync(KEYS.seed, seed)
  return seed
}

export function getQuestionHistory() {
  return read<QuestionHistory[]>(KEYS.history, [])
}

export function addQuestionHistory(item: QuestionHistory) {
  Taro.setStorageSync(KEYS.history, [item, ...getQuestionHistory()].slice(0, 30))
}

export function clearUserData() {
  Object.values(KEYS).forEach((key) => Taro.removeStorageSync(key))
}

export function getDailyUsage(date = new Date().toISOString().slice(0, 10)) {
  return read<{ date: string; count: number }>(KEYS.usage, { date, count: 0 }).date === date
    ? read<{ date: string; count: number }>(KEYS.usage, { date, count: 0 }).count
    : 0
}

export function markDailyUsage(date = new Date().toISOString().slice(0, 10)) {
  Taro.setStorageSync(KEYS.usage, { date, count: getDailyUsage(date) + 1 })
}

export function saveUnlock(key: string, token: string) {
  const unlocks = read<Record<string, string>>(KEYS.unlocks, {})
  Taro.setStorageSync(KEYS.unlocks, { ...unlocks, [key]: token })
}

export function getUnlock(key: string) {
  return read<Record<string, string>>(KEYS.unlocks, {})[key] || ''
}

export function removeUnlock(key: string) {
  const unlocks = read<Record<string, string>>(KEYS.unlocks, {})
  if (!unlocks[key]) return
  const next = { ...unlocks }
  delete next[key]
  Taro.setStorageSync(KEYS.unlocks, next)
}
