import { Button, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useState } from 'react'
import { Disclaimer } from '../../components/Disclaimer'
import { Loading } from '../../components/Loading'
import { UnlockCard } from '../../components/UnlockCard'
import { palmReading, PalmReadingResponse } from '../../lib/api'
import { compressPalmImage, uploadPalmImage } from '../../lib/image'
import { getUnlock, removeUnlock, saveUnlock } from '../../lib/storage'

function errorMessage(error: PalmReadingResponse['error'], fallback: string) {
  if (typeof error === 'string' && error) return error
  if (error && typeof error === 'object' && error.message) return error.message
  return fallback
}

export default function PalmPage() {
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<PalmReadingResponse | null>(null)
  const [requestId, setRequestId] = useState('')
  const [imageFileId, setImageFileId] = useState('')
  const [error, setError] = useState('')

  const choosePalm = async () => {
    setError('')
    try {
      const chosen = await Taro.chooseImage({ count: 1, sizeType: ['compressed'], sourceType: ['album', 'camera'] })
      setLoading(true)
      const compressedPath = await compressPalmImage(chosen.tempFilePaths[0])
      const fileID = await uploadPalmImage(compressedPath)
      setImageFileId(fileID)
      const response = await palmReading({ action: 'summary', imageFileId: fileID })
      setResult(response)
      setRequestId(response.requestId || '')
      if (!response.ok) setError(errorMessage(response.error, '识别失败，请重新拍摄'))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '识别失败，请重新拍摄')
    } finally {
      setLoading(false)
    }
  }

  const unlock = async () => {
    setError('')
    if (!requestId) {
      setError('请先完成简版识别')
      return
    }
    setLoading(true)
    try {
      const storageKey = `palm:${requestId}`
      let unlockToken = getUnlock(storageKey)
      if (!unlockToken) {
        const unlocked = await palmReading({ action: 'unlock', requestId })
        if (!unlocked.ok || !unlocked.unlockToken) {
          setError(errorMessage(unlocked.error, '解锁失败，请稍后再试'))
          return
        }
        unlockToken = unlocked.unlockToken
        saveUnlock(storageKey, unlockToken)
      }
      const detail = await palmReading({ action: 'detail', requestId, unlockToken, imageFileId })
      if (!detail.ok) {
        if (detail.error && typeof detail.error === 'object' && detail.error.code === 'UNLOCK_REQUIRED') removeUnlock(storageKey)
        setError(errorMessage(detail.error, '详细结果暂时不可用，请稍后再试'))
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
      <Text className='page-title'>拍照测</Text>
      <Text className='page-subtitle'>光线明亮，手掌摊开，占满画面。图片会压缩后进入安全识别流程。</Text>
      <View className='section'>
        <Text className='section-title'>拍手相</Text>
        <Text className='body-text muted'>图片会先压缩成长边不超过 1280px 的 JPEG，云函数处理后删除临时文件。未配置模型时会返回安全的备用提示。</Text>
        <Button className='button' onClick={choosePalm}>选择或拍摄手掌照片</Button>
      </View>
      {loading && <Loading label='正在看看掌纹是否清晰……' />}
      {error && <View className='error-box'><Text>{error}</Text></View>}
      {result?.ok && !loading && (
        <View className='section'>
          <Text className='section-title'>简版结果</Text>
          <Text className='body-text'>{result.summary}</Text>
          <Text className='body-text muted'>{result.preview}</Text>
          {!result.lines && result.detailLocked && <UnlockCard onUnlock={unlock} />}
          {result.lines && (
            <View>
              <Text className='body-text'>事业线 · {result.lines.career}</Text>
              <Text className='body-text'>感情线 · {result.lines.love}</Text>
              <Text className='body-text'>生命线 · {result.lines.life}</Text>
            </View>
          )}
        </View>
      )}
      <Disclaimer />
    </View>
  )
}
