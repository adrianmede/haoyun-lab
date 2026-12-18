import { Button, Text, View } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { useState } from 'react'
import { Disclaimer } from '../../components/Disclaimer'
import { dailyFortune } from '../../lib/deterministic'
import { getProfile, getUserSeed, Profile } from '../../lib/storage'

export default function TodayPage() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [fortune, setFortune] = useState(() => dailyFortune(new Date().toISOString().slice(0, 10), getUserSeed(), '默认'))

  useDidShow(() => {
    const currentProfile = getProfile()
    setProfile(currentProfile)
    setFortune(dailyFortune(new Date().toISOString().slice(0, 10), getUserSeed(), currentProfile?.zodiac || '默认'))
  })

  const showShareTip = () => {
    Taro.showToast({ title: '阶段一已保留分享卡入口', icon: 'none' })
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
        <Button className='button secondary' onClick={showShareTip}>生成今日分享卡</Button>
      </View>

      <Disclaimer />
    </View>
  )
}
