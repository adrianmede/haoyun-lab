import { Text, View } from '@tarojs/components'
import { Disclaimer } from '../../components/Disclaimer'

export default function PrivacyPage() {
  return (
    <View className='page'>
      <Text className='page-title'>隐私政策</Text>
      <View className='section'>
        <Text className='section-title'>我们会使用哪些信息</Text>
        <Text className='body-text'>本阶段仅在设备保存你主动填写的档案、问题历史、模拟解锁凭证和每日使用记录。拍照测功能会把你主动选择的图片压缩后上传到微信云开发临时文件，用于识别流程，云函数处理后会尝试删除临时文件。</Text>
        <Text className='section-title'>信息如何使用</Text>
        <Text className='body-text'>信息只用于生成本产品的娱乐内容、保存历史和完成解锁流程。阶段二接入模型时，AI Key 只保存在云函数环境变量，前端不会读取或保存。</Text>
        <Text className='section-title'>你的选择</Text>
        <Text className='body-text'>你可以在“我的”页面删除本地档案和历史记录。你也可以停止使用拍照测功能。所有内容仅供娱乐和自我观察，不构成医疗、投资或人生决策建议。</Text>
      </View>
      <Disclaimer />
    </View>
  )
}
