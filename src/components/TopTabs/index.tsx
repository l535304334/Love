import { memo } from 'react'
import { View, Text } from '@tarojs/components'
import './index.scss'

interface Tab {
  key: string
  label: string
  badge?: number
}

interface Props {
  tabs: Tab[]
  current: string
  onChange: (key: string) => void
}

function TopTabs(props: Props) {
  const { tabs, current, onChange } = props

  return (
    <View className='top-tabs'>
      <View className='tabs-inner'>
        {tabs.map((tab) => (
          <View
            key={tab.key}
            className={`tab-item ${current === tab.key ? 'active' : ''}`}
            onClick={() => {
              if (current !== tab.key) onChange(tab.key)
            }}
          >
            <Text className='tab-label'>{tab.label}</Text>
            {tab.badge !== undefined && tab.badge > 0 && (
              <View className='tab-badge'>
                <Text className='badge-text'>{tab.badge > 99 ? '99+' : tab.badge}</Text>
              </View>
            )}
            {current === tab.key && <View className='tab-indicator' />}
          </View>
        ))}
      </View>
    </View>
  )
}

export default memo(TopTabs)
