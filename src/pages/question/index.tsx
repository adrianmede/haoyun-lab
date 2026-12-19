import { Button, Input, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useState } from 'react'
import { Disclaimer } from '../../components/Disclaimer'
import { Loading } from '../../components/Loading'
import { UnlockCard } from '../../components/UnlockCard'
import { tarotReading, TarotReadingResponse } from '../../lib/api'
import { addQuestionHistory, getDailyUsage, getProfile, getUnlock, markDailyUsage, removeUnlock, saveUnlock } from '../../lib/storage'

const cards = ['星星', '隐者', '力量']

function errorMessage(error: TarotReadingResponse['error'], fallback: string) {
  if (typeof error === 'string' && error) return error
  if (error && typeof error === 'object' && error.message) return error.message
  return fallback
}

export default function QuestionPage() {
  const [question, setQuestion] = useState('')
  const [result, setResult] = useState<TarotReadingResponse | null>(null)
  const [requestId, setRequestId] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const ask = async () => {
    if (!question.trim()) {
      Taro.showToast({ title: '先写下一个具体问题', icon: 'none' })
      return
    }
    if (getDailyUsage() >= 1) {
      Taro.showToast({ title: '今天的免费次数已用完', icon: 'none' })
      return
    }
    setLoading(true)
    setError('')
    try {
      const response = await tarotReading({
        action: 'summary',
        question: question.trim(),
        category: 'other',
        cards: cards.map((name, index) => ({ position: ['past', 'present', 'future'][index], name, orientation: index === 1 ? 'reversed' : 'upright' })),
        profile: getProfile(),
      })
      setResult(response)
      setRequestId(response.requestId || 'mock-request')
      if (!response.ok) {
        setError(errorMessage(response.error, '暂时没有拿到解读，请稍后重试'))
        return
      }
      markDailyUsage()
      addQuestionHistory({ id: Date.now().toString(), createdAt: new Date().toISOString(), question: question.trim(), summary: response.summary || '' })
    } catch {
      setError('暂时没有拿到解读，请稍后重试')
    } finally {
      setLoading(false)
    }
  }

  const unlock = async () => {
    setError('')
    if (!requestId) {
      setError('请先完成简版解读')
      return
    }
    setLoading(true)
    try {
      const storageKey = `tarot:${requestId}`
      let unlockToken = getUnlock(storageKey)
      if (!unlockToken) {
        const unlocked = await tarotReading({ action: 'unlock', requestId })
        if (!unlocked.ok || !unlocked.unlockToken) {
          setError(errorMessage(unlocked.error, '解锁失败，请稍后再试'))
          return
        }
        unlockToken = unlocked.unlockToken
        saveUnlock(storageKey, unlockToken)
      }
      const detail = await tarotReading({ action: 'detail', requestId, unlockToken })
      if (!detail.ok) {
        if (detail.error && typeof detail.error === 'object' && detail.error.code === 'UNLOCK_REQUIRED') removeUnlock(storageKey)
        setError(errorMessage(detail.error, '详细解读暂时不可用，请稍后再试'))
        return
      }
      setResult((current) => current ? { ...current, ...detail } : current)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '解锁失败，请稍后再试')
    } finally {
      setLoading(false)
    }
  }

  return (
    <View className='page'>
      <Text className='page-title'>问一事</Text>
      <Text className='page-subtitle'>把问题说具体一点，用三张牌得到一份温和提示。</Text>
      <View className='section'>
        <Text className='section-title'>你的问题</Text>
        <Input className='input' maxlength={120} value={question} onInput={(event) => setQuestion(event.detail.value)} placeholder='例如：最近换工作该怎么考虑？' />
        <View className='card-row'>
          {cards.map((card, index) => <View className='mini-card' key={card}><Text className='mini-label'>{['过去', '现在', '未来'][index]}</Text><Text className='mini-value'>{card}</Text></View>)}
        </View>
        <Button className='button' onClick={ask}>开始三牌解读</Button>
      </View>
      {loading && <Loading label='正在为你翻牌……' />}
      {error && <View className='error-box'><Text>{error}</Text></View>}
      {result?.ok && !loading && (
        <View className='section'>
          <Text className='section-title'>简版解读</Text>
          <Text className='body-text'>{result.summary}</Text>
          <Text className='body-text muted'>{result.preview}</Text>
          {!result.detail && result.detailLocked && <UnlockCard onUnlock={unlock} />}
          {result.detail && (
            <View>
              <Text className='body-text'>过去 · {result.detail.past}</Text>
              <Text className='body-text'>现在 · {result.detail.present}</Text>
              <Text className='body-text'>未来 · {result.detail.future}</Text>
              <Text className='body-text gold'>本周小行动 · 先完成一件能验证方向的小事。</Text>
            </View>
          )}
        </View>
      )}
      <Disclaimer />
    </View>
  )
}
