import { Button, Input, Picker, Text, View } from '@tarojs/components'
import { useState } from 'react'
import Taro from '@tarojs/taro'
import { Disclaimer } from '../../components/Disclaimer'
import { relationshipScore } from '../../lib/deterministic'
import { callCloudFunction } from '../../lib/cloud'
import { clearUserData, getProfile, Profile, saveProfile } from '../../lib/storage'

const zodiacList = ['白羊座', '金牛座', '双子座', '巨蟹座', '狮子座', '处女座', '天秤座', '天蝎座', '射手座', '摩羯座', '水瓶座', '双鱼座']

export default function MePage() {
  const [profile, setProfile] = useState<Profile>(() => getProfile() || { birthday: '', zodiac: '白羊座' })
  const [firstZodiac, setFirstZodiac] = useState(() => getProfile()?.zodiac || '白羊座')
  const [otherZodiac, setOtherZodiac] = useState('狮子座')
  const [score, setScore] = useState<number | null>(null)
  const [relationshipAdvice, setRelationshipAdvice] = useState('')

  const update = (patch: Partial<Profile>) => setProfile((current) => ({ ...current, ...patch }))

  const save = () => {
    saveProfile(profile)
    Taro.showToast({ title: '档案已保存', icon: 'success' })
  }

  const remove = () => {
    clearUserData()
    setProfile({ birthday: '', zodiac: '白羊座' })
    setScore(null)
    Taro.showToast({ title: '本地档案已删除', icon: 'success' })
  }

  return (
    <View className='page'>
      <Text className='page-title'>我的</Text>
      <Text className='page-subtitle'>档案只保存在当前设备，可随时删除。</Text>
      <View className='section'>
        <Text className='section-title'>我的档案</Text>
        <Input className='input' value={profile.birthday} onInput={(event) => update({ birthday: event.detail.value })} placeholder='生日，例如 1995-08-20' />
        <Picker mode='selector' range={zodiacList} value={Math.max(zodiacList.indexOf(profile.zodiac), 0)} onChange={(event) => update({ zodiac: zodiacList[Number(event.detail.value)] })}>
          <View className='input'><Text>{profile.zodiac}</Text></View>
        </Picker>
        <Button className='button' onClick={save}>保存档案</Button>
        <Button className='button secondary' onClick={remove}>删除本地档案</Button>
      </View>
      <View className='section'>
        <Text className='section-title'>关系契合度</Text>
        <Text className='body-text muted'>阶段二由云函数生成，同一对星座会先显示本地备用结果，未配置模型时继续使用备用提示。</Text>
        <Picker mode='selector' range={zodiacList} value={zodiacList.indexOf(firstZodiac)} onChange={(event) => setFirstZodiac(zodiacList[Number(event.detail.value)])}>
          <View className='input'><Text>第一人 · {firstZodiac}</Text></View>
        </Picker>
        <Picker mode='selector' range={zodiacList} value={zodiacList.indexOf(otherZodiac)} onChange={(event) => setOtherZodiac(zodiacList[Number(event.detail.value)])}>
          <View className='input'><Text>第二人 · {otherZodiac}</Text></View>
        </Picker>
        <Button className='button' onClick={() => {
          const fallback = relationshipScore(firstZodiac, otherZodiac)
          setScore(fallback.score)
          setRelationshipAdvice('相处时记得给彼此留一点空间。')
          void callCloudFunction<{ ok: boolean; result?: { score?: number; advice?: string } }>('textReading', { kind: 'relationship', first: firstZodiac, second: otherZodiac }).then((response) => {
            if (response.ok && response.result) {
              if (typeof response.result.score === 'number') setScore(response.result.score)
              if (response.result.advice) setRelationshipAdvice(response.result.advice)
            }
          }).catch(() => undefined)
        }}>查看契合度</Button>
        {score !== null && <Text className='body-text gold'>契合度 {score}% · {relationshipAdvice || '相处时记得给彼此留一点空间。'}</Text>}
      </View>
      <View className='section'>
        <Text className='section-title'>隐私与使用说明</Text>
        <Button className='button secondary' onClick={() => Taro.navigateTo({ url: '/pages/privacy/index' })}>查看隐私政策</Button>
      </View>
      <Disclaimer />
    </View>
  )
}
