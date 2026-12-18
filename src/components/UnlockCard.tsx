import { Button, Text, View } from '@tarojs/components'

export function UnlockCard({ onUnlock }: { onUnlock: () => void }) {
  return (
    <View className='unlock-card'>
      <Text className='section-title'>详细解读</Text>
      <Text className='body-text muted'>阶段一使用模拟解锁。解锁后由云函数校验并单独下发详细内容。</Text>
      <Button className='button' onClick={onUnlock}>模拟解锁</Button>
    </View>
  )
}
