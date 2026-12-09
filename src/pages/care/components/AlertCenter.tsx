import { View, Text, Switch } from '@tarojs/components'

type MessageType = 'note' | 'letter' | 'pickup' | 'memo'

interface AlertCenterProps {
  periodAlert: boolean
  noteAlert: boolean
  letterAlert: boolean
  pickupAlert: boolean
  memoAlert: boolean
  savingNotification: boolean
  onPeriodAlertChange: (value: boolean) => void
  onMessageAlertChange: (type: MessageType, value: boolean) => void
}

interface MessageAlertItem {
  type: MessageType
  icon: string
  label: string
  desc: string
  checked: boolean
}

// 提醒中心：经期提醒 + 留言/书信/取件/备忘消息提醒开关
export default function AlertCenter(props: AlertCenterProps) {
  const {
    periodAlert, noteAlert, letterAlert, pickupAlert, memoAlert,
    savingNotification, onPeriodAlertChange, onMessageAlertChange,
  } = props

  const messageItems: MessageAlertItem[] = [
    { type: 'note', icon: '💬', label: '留言提醒', desc: '对方发留言时推送通知', checked: noteAlert },
    { type: 'letter', icon: '✉️', label: '书信提醒', desc: '对方发书信时推送通知', checked: letterAlert },
    { type: 'pickup', icon: '📦', label: '取件提醒', desc: '对方添加取件提醒时推送', checked: pickupAlert },
    { type: 'memo', icon: '📝', label: '备忘提醒', desc: '对方添加备忘录时推送', checked: memoAlert },
  ]

  return (
    <View className='care-section'>
      <View className='section-header'>
        <Text className='section-title'>提醒中心</Text>
        {savingNotification && <Text className='section-saving'>保存中...</Text>}
      </View>

      {/* 经期提醒 */}
      <View className='alert-item'>
        <View className='alert-item-left'>
          <Text className='alert-item-icon'>🌸</Text>
          <View>
            <Text className='alert-item-label'>经期提醒</Text>
            <Text className='alert-item-desc'>在经期到来前推送通知</Text>
          </View>
        </View>
        <Switch
          className='alert-switch'
          color='#FF8FAB'
          checked={periodAlert}
          onChange={(e) => onPeriodAlertChange(e.detail.value)}
        />
      </View>

      <View className='alert-divider' />

      {/* 消息提醒小标题 */}
      <View className='alert-group-title'>
        <Text className='alert-group-title-text'>消息提醒</Text>
        <Text className='alert-group-title-desc'>开启后，对方发送相应消息时你会收到微信通知</Text>
      </View>

      {messageItems.map((item) => (
        <View key={item.type} className='alert-item'>
          <View className='alert-item-left'>
            <Text className='alert-item-icon'>{item.icon}</Text>
            <View>
              <Text className='alert-item-label'>{item.label}</Text>
              <Text className='alert-item-desc'>{item.desc}</Text>
            </View>
          </View>
          <Switch
            className='alert-switch'
            color='#FF8FAB'
            checked={item.checked}
            onChange={(e) => onMessageAlertChange(item.type, e.detail.value)}
          />
        </View>
      ))}
    </View>
  )
}
