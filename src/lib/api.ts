import { callCloudFunction } from './cloud'

export type TarotReadingResponse = {
  ok: boolean
  action: 'summary' | 'unlock' | 'detail'
  summary?: string
  preview?: string
  detail?: { past: string; present: string; future: string }
  unlockToken?: string
  detailLocked?: boolean
  unlockRequired?: boolean
  requestId?: string
  error?: string
}

export type PalmReadingResponse = {
  ok: boolean
  action: 'summary' | 'unlock' | 'detail'
  summary?: string
  preview?: string
  lines?: { career: string; love: string; life: string }
  unlockToken?: string
  detailLocked?: boolean
  unlockRequired?: boolean
  requestId?: string
  error?: string
}

export function tarotReading(data: Record<string, unknown>) {
  return callCloudFunction<TarotReadingResponse>('tarotReading', data)
}

export function palmReading(data: Record<string, unknown>) {
  return callCloudFunction<PalmReadingResponse>('palmReading', data)
}
