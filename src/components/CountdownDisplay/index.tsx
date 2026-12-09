import { memo } from 'react'
import { View, Text } from '@tarojs/components'
import './index.scss'

interface Props {
  days: number
  label: string
  subtitle?: string
}

function CountdownDisplay(props: Props) {
  const { days, label, subtitle } = props

  // 守卫：NaN/负数/非有限数显示占位
  if (!Number.isFinite(days) || days < 0) {
    return (
      <View className='countdown-display'>
        <View className='countdown-number'>
          <Text className='countdown-days'>
            <Text className='countdown-flip'>--</Text>
          </Text>
          <Text className='countdown-unit'>天</Text>
        </View>
        <Text className='countdown-label'>{label}</Text>
        {subtitle ? <Text className='countdown-subtitle'>{subtitle}</Text> : null}
      </View>
    )
  }

  // 将天数拆分为单个数字，用于翻页动画
  const digits = String(Math.floor(days)).split('')

  return (
    <View className='countdown-display'>
      <View className='countdown-number'>
        <Text className='countdown-days'>
          {digits.map((digit, index) => (
            <Text key={`${digit}-${index}`} className='countdown-flip'>{digit}</Text>
          ))}
        </Text>
        <Text className='countdown-unit'>天</Text>
      </View>
      <Text className='countdown-label'>{label}</Text>
      {subtitle ? <Text className='countdown-subtitle'>{subtitle}</Text> : null}
    </View>
  )
}

export default memo(CountdownDisplay)
