import { useState } from 'react'
import { View, Text, Input } from '@tarojs/components'
import { EMOJI_LIST } from './types'

// 添加打卡项的弹出表单：管理自身的输入草稿，提交时通过 onAdd 回调上抛
interface Props {
  onClose: () => void
  onAdd: (name: string, type: 'daily' | 'free', emoji: string) => void
}

export default function CheckinAddForm({ onClose, onAdd }: Props) {
  const [name, setName] = useState('')
  const [type, setType] = useState<'daily' | 'free'>('daily')
  const [emoji, setEmoji] = useState('❤️')

  const reset = () => {
    setName('')
    setType('daily')
    setEmoji('❤️')
  }

  const handleClose = () => {
    reset()
    onClose()
  }

  const handleSubmit = () => {
    onAdd(name, type, emoji)
    reset()
  }

  return (
    <View className='checkins-form-overlay'>
      <View className='checkins-form'>
        <Text className='checkins-form-title'>添加打卡项</Text>

        <Text className='checkins-form-label'>名称</Text>
        <View className='checkins-form-input-wrap'>
          <Input
            className='checkins-form-input'
            placeholder='输入打卡项名称'
            value={name}
            onInput={(e) => setName(e.detail.value)}
          />
        </View>

        <Text className='checkins-form-label'>类型</Text>
        <View className='checkins-form-types'>
          <View
            className={`checkins-form-type ${type === 'daily' ? 'active' : ''}`}
            onClick={() => setType('daily')}
          >
            <Text>每日</Text>
          </View>
          <View
            className={`checkins-form-type ${type === 'free' ? 'active' : ''}`}
            onClick={() => setType('free')}
          >
            <Text>自由</Text>
          </View>
        </View>

        <Text className='checkins-form-label'>图标</Text>
        <View className='checkins-form-emojis'>
          {EMOJI_LIST.map((e) => (
            <View
              key={e}
              className={`checkins-form-emoji ${emoji === e ? 'active' : ''}`}
              onClick={() => setEmoji(e)}
            >
              <Text>{e}</Text>
            </View>
          ))}
        </View>

        <View className='checkins-form-actions'>
          <View className='checkins-form-cancel' onClick={handleClose}>
            <Text>取消</Text>
          </View>
          <View className='checkins-form-submit' onClick={handleSubmit}>
            <Text>确认添加</Text>
          </View>
        </View>
      </View>
    </View>
  )
}
