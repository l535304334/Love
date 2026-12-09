import { useState, useEffect, useCallback, useRef } from 'react'
import { View, Text, Input } from '@tarojs/components'
import './index.scss'

interface Props {
  emoji: string
  mood: string
  activity?: string
  editable?: boolean
  onUpdate?: (data: { emoji: string; mood: string; activity: string }) => void
}

// 第一套：emoji 选表情
const EMOJI_LIST = ['😊', '😢', '😴', '🥱', '😡', '🤒', '😰', '🥰', '😎', '🤩', '😐', '😭']
// 第二套：预设词选活动（符合设计文档）
const PRESET_MOODS = [
  '上课', '考研复习', '图书馆', '运动', '游戏', '社团',
  '休息', '吃好吃的', '备考中', '考试周', '写论文', '不想说话',
]

export default function MoodStatus(props: Props) {
  const { emoji, mood, activity: propActivity, editable, onUpdate } = props
  const [editing, setEditing] = useState<boolean>(false)
  const [selectedEmoji, setSelectedEmoji] = useState<string>(emoji || '😊')
  const [selectedMood, setSelectedMood] = useState<string>(mood || '')
  const [activity, setActivity] = useState<string>(propActivity || '')

  // M6: 响应 props 变化，回显今日已记录心情（用户编辑中时不覆盖）
  // 用 ref 读取最新的 editing，避免把它放进 effect 依赖导致保存后误重置
  const editingRef = useRef<boolean>(editing)
  // 在 effect 中同步 ref（避免 render 中写 ref 的 react-hooks/refs 警告）
  useEffect(() => { editingRef.current = editing })
  useEffect(() => {
    if (editingRef.current) return
    setSelectedEmoji(emoji || '😊')
    setSelectedMood(mood || '')
    setActivity(propActivity || '')
    // 仅在 props 变化时同步，不依赖 editing
  }, [emoji, mood, propActivity])

  const toggleEdit = useCallback(() => {
    setEditing((prev) => !prev)
  }, [])

  const handleSelectEmoji = useCallback((e: string) => {
    setSelectedEmoji(e)
  }, [])

  const handleSelectMood = useCallback((m: string) => {
    setSelectedMood(m)
  }, [])

  const handleActivityInput = useCallback((e: any) => {
    setActivity(e.detail.value)
  }, [])

  const handleSave = useCallback(async () => {
    try {
      await onUpdate?.({
        emoji: selectedEmoji,
        mood: selectedMood,
        activity,
      })
      setEditing(false)
    } catch (err) {
      // 保存失败时保留编辑面板，让用户重试
      console.error('[MoodStatus] 保存失败:', err)
    }
  }, [onUpdate, selectedEmoji, selectedMood, activity])

  if (editable && editing) {
    return (
      <View className='mood-status mood-status--edit'>
        {/* 第一套：Emoji 选表情 */}
        <View className='mood-emoji-grid'>
          {EMOJI_LIST.map((e) => (
            <View
              key={e}
              className={`mood-emoji-item ${selectedEmoji === e ? 'active' : ''}`}
              onClick={() => handleSelectEmoji(e)}
            >
              <Text className='mood-emoji-text'>{e}</Text>
            </View>
          ))}
        </View>

        {/* 第二套：预设词选活动 */}
        <View className='mood-preset-grid'>
          {PRESET_MOODS.map((m) => (
            <View
              key={m}
              className={`mood-preset-item ${selectedMood === m ? 'active' : ''}`}
              onClick={() => handleSelectMood(m)}
            >
              <Text className='mood-preset-text'>{m}</Text>
            </View>
          ))}
        </View>

        {/* 正在做什么 */}
        <View className='mood-activity-group'>
          <Text className='mood-activity-label'>正在做什么</Text>
          <View className='mood-activity-input-wrap'>
            <Input
              className='mood-activity-input'
              placeholder='看书、上课、吃饭...'
              value={activity}
              onInput={handleActivityInput}
            />
          </View>
        </View>

        {/* 保存按钮 */}
        <View className='mood-save-btn' onClick={handleSave}>
          <Text className='mood-save-text'>更新心情</Text>
        </View>
      </View>
    )
  }

  // 只读模式
  return (
    <View className='mood-status' onClick={editable ? toggleEdit : undefined}>
      <Text className='mood-emoji'>{emoji || '😊'}</Text>
      <View className='mood-info'>
        {mood ? <Text className='mood-text'>{mood}</Text> : null}
        {propActivity ? <Text className='mood-activity'>正在 {propActivity}</Text> : null}
      </View>
    </View>
  )
}
