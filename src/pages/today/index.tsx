import { Button, Canvas, Image, Text, View } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { useRef, useState } from 'react'
import { Disclaimer } from '../../components/Disclaimer'
import { callCloudFunction } from '../../lib/cloud'
import { dailyFortune } from '../../lib/deterministic'
import { getProfile, getUserSeed, Profile } from '../../lib/storage'

function wrapShareText(value: string, maxChars = 18, maxLines = 3) {
  const chars = Array.from(value || '')
  const lines: string[] = []
  for (let index = 0; index < chars.length && lines.length < maxLines; index += maxChars) {
    lines.push(chars.slice(index, index + maxChars).join(''))
  }
  if (chars.length > maxChars * maxLines && lines.length) {
    lines[lines.length - 1] = `${lines[lines.length - 1].slice(0, -1)}…`
  }
  return lines.length ? lines : ['']
}

export default function TodayPage() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [fortune, setFortune] = useState(() => dailyFortune(new Date().toISOString().slice(0, 10), getUserSeed(), '默认'))
  const [sharePath, setSharePath] = useState('')
  const modelKeyRef = useRef('')

  useDidShow(() => {
    const currentProfile = getProfile()
    setProfile(currentProfile)
    const date = new Date().toISOString().slice(0, 10)
    const zodiac = currentProfile?.zodiac || '默认'
    const localFortune = dailyFortune(date, getUserSeed(), zodiac)
    setFortune(localFortune)
    const modelKey = `${date}:${zodiac}`
    if (modelKeyRef.current === modelKey) return
    modelKeyRef.current = modelKey
    void callCloudFunction<{ ok: boolean; result?: Partial<typeof localFortune> }>('textReading', { kind: 'fortune', date, zodiac }).then((response) => {
      if (response.ok && response.result) setFortune((current) => ({ ...current, ...response.result }))
    }).catch(() => undefined)
  })

  const generateShareCard = () => {
    try {
      const context = Taro.createCanvasContext('fortune-share')
      context.setFillStyle('#1b1430')
      context.fillRect(0, 0, 600, 900)
      context.setFillStyle('#f6dda0')
      context.setFontSize(34)
      context.fillText('好运研究所 · 今日提示', 40, 78)
      context.setFillStyle('#f9f4ff')
      context.setFontSize(27)
      context.fillText(`综合 ${fortune.scores.overall}  ·  爱情 ${fortune.scores.love}`, 40, 150)
      context.fillText(`事业 ${fortune.scores.career}  ·  幸运数字 ${fortune.luckyNumber}`, 40, 205)
      context.setFillStyle('#aaa1c1')
      context.setFontSize(23)
      context.fillText(`幸运色 ${fortune.luckyColor}  ·  ${fortune.card} ${fortune.orientation}`, 40, 260)
      wrapShareText(fortune.advice).forEach((line, index) => context.fillText(line, 40, 340 + index * 38))
      context.draw(false, async () => {
        try {
          const output = await Taro.canvasToTempFilePath({ canvasId: 'fortune-share', width: 600, height: 900 })
          setSharePath(output.tempFilePath)
          Taro.showToast({ title: '分享卡已生成', icon: 'success' })
        } catch { Taro.showToast({ title: '当前环境暂不支持生成图片', icon: 'none' }) }
      })
    } catch { Taro.showToast({ title: '当前环境暂不支持生成图片', icon: 'none' }) }
  }

  const saveShareCard = async () => {
    if (!sharePath) return
    try {
      await Taro.saveImageToPhotosAlbum({ filePath: sharePath })
      Taro.showToast({ title: '已保存到相册', icon: 'success' })
    } catch { Taro.showToast({ title: '保存失败，请检查相册权限', icon: 'none' }) }
  }

  return (
    <View className='page'>
      <Text className='page-title'>今日</Text>
      <Text className='page-subtitle'>给 {profile?.zodiac || '今天的你'} 一点温和提示</Text>

      <View className='section'>
        <Text className='section-title'>今日运势</Text>
        <Text className='body-text'>{fortune.advice}</Text>
        <View className='card-row'>
          <View className='mini-card'><Text className='mini-label'>综合</Text><Text className='mini-value'>{fortune.scores.overall}</Text></View>
          <View className='mini-card'><Text className='mini-label'>爱情</Text><Text className='mini-value'>{fortune.scores.love}</Text></View>
          <View className='mini-card'><Text className='mini-label'>事业</Text><Text className='mini-value'>{fortune.scores.career}</Text></View>
        </View>
        <Text className='body-text muted'>幸运色 {fortune.luckyColor} · 幸运数字 {fortune.luckyNumber}</Text>
      </View>

      <View className='section'>
        <Text className='section-title'>每日抽牌</Text>
        <Text className='body-text gold'>{fortune.card} · {fortune.orientation}</Text>
        <Text className='body-text'>今天适合把注意力放回能控制的小事。</Text>
        <Button className='button secondary' onClick={generateShareCard}>生成今日分享卡</Button>
        {sharePath && <Image className='share-preview' src={sharePath} mode='widthFix' />}
        {sharePath && <Button className='button secondary' onClick={saveShareCard}>保存到相册</Button>}
      </View>

      <View className='section'>
        <Text className='section-title'>关系契合度</Text>
        <Text className='body-text muted'>选择两个人的星座，看看相处时可以留意什么。</Text>
        <Button className='button' onClick={() => Taro.switchTab({ url: '/pages/me/index' })}>进入关系契合度</Button>
      </View>

      <Canvas canvasId='fortune-share' className='share-canvas' />

      <Disclaimer />
    </View>
  )
}
