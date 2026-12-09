import { useEffect, useRef, useState } from 'react'
import { View, Text, Input, Textarea, Picker } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useUserStore } from '../../stores/useUserStore'
import { TEMPLATE_IDS } from '../../config/cloud'
import type { CloudResult } from '../../types/cloud'
import { CODE, type AiResultData } from '../../types/cloud'
import { aiCheckTone, aiGeneratePoem, aiPolishLetter, aiStartLetter, sendLetter } from '../../services/api'
import { toastError } from '../../utils/toast'
import AiButton from '../../components/AiButton'
import AiSuggestionModal from '../../components/AiSuggestionModal'
import './index.scss'

type AiModalMode = 'replace' | 'append' | 'view'
type AiAction = 'polish' | 'start' | 'tone' | 'poem'

interface AiModalState {
  visible: boolean
  title: string
  icon: string
  hint: string
  mode: AiModalMode
  suggestion: string
}

const AI_MODAL_CLOSED: AiModalState = {
  visible: false, title: '', icon: '✨', hint: '', mode: 'view', suggestion: '',
}

// 各 AI 动作的调用方式与结果弹窗文案
const AI_ACTIONS: Record<AiAction, {
  run: (title: string, content: string) => Promise<CloudResult<AiResultData>>
  requireContent?: boolean
  modal: Omit<AiModalState, 'visible' | 'suggestion'>
}> = {
  polish: {
    run: (_t, content) => aiPolishLetter(content),
    requireContent: true,
    modal: { title: '润色建议', icon: '✍️', hint: 'AI 已对您的文字进行润色，点击「采纳替换」可用润色结果替换当前正文。', mode: 'replace' },
  },
  start: {
    run: (title) => aiStartLetter(title),
    modal: { title: '开头建议', icon: '💡', hint: 'AI 为您生成了一个温馨的开头，点击「追加到正文」可加到当前正文末尾。', mode: 'append' },
  },
  tone: {
    run: (_t, content) => aiCheckTone(content),
    requireContent: true,
    modal: { title: '语气检查', icon: '🔍', hint: 'AI 分析了您书信中的语气和情感表达，供您参考。', mode: 'view' },
  },
  poem: {
    run: (title) => aiGeneratePoem(title || '思念'),
    modal: { title: 'AI 生成诗歌', icon: '📜', hint: 'AI 为您创作了一首诗歌，点击「采纳替换」可填入正文。', mode: 'replace' },
  },
}

export default function LetterCompose() {
  const [format, setFormat] = useState<'letter' | 'poem'>('letter')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [scheduledDate, setScheduledDate] = useState('')
  const [scheduledTime, setScheduledTime] = useState('09:00')
  const [sending, setSending] = useState(false)
  const [envelopeAnim, setEnvelopeAnim] = useState(false)
  const [aiAction, setAiAction] = useState<AiAction | null>(null)
  const [aiModal, setAiModal] = useState<AiModalState>(AI_MODAL_CLOSED)

  const sendTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => {
    if (sendTimer.current) clearTimeout(sendTimer.current)
  }, [])

  const scheduledAt = scheduledDate ? `${scheduledDate} ${scheduledTime || '09:00'}` : ''

  const handleSend = async () => {
    if (!title.trim() || !content.trim()) return toastError('请输入标题和内容')
    if (sending) return

    // 定时发送校验：必须是未来时间（精确到分钟）
    if (scheduledAt) {
      const scheduled = new Date(scheduledAt.replace(/-/g, '/'))
      if (scheduled.getTime() <= Date.now()) return toastError('定时发送时间必须晚于现在')
    }

    // 请求订阅消息授权（书信到达通知），必须在用户点击事件中调用；拒绝不影响发送
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Taro API: requestSubscribeMessage 类型定义不完整
      await Taro.requestSubscribeMessage({ tmplIds: [TEMPLATE_IDS.LETTER] } as any)
    } catch (_e) { /* 忽略 */ }

    // 立即标记发送中（防重复）+ 播放信封动画，动画完成后执行实际发送
    setEnvelopeAnim(true)
    setSending(true)

    sendTimer.current = setTimeout(async () => {
      const { userId, pairId } = useUserStore.getState()
      if (!userId || !pairId) {
        toastError('请先配对')
        setEnvelopeAnim(false)
        setSending(false)
        return
      }

      const res = await sendLetter({
        pairId,
        format,
        title: title.trim(),
        content: content.trim(),
        scheduledAt: scheduledAt || null,
      })
      if (res.code !== CODE.SUCCESS) {
        toastError(res.message || '发送失败')
        setSending(false)
        setEnvelopeAnim(false)
        return
      }
      setEnvelopeAnim(false)
      Taro.showToast({ title: '发送成功', icon: 'success', duration: 1500 })
      setTimeout(() => Taro.navigateBack(), 1500)
    }, 800)
  }

  const runAi = async (action: AiAction) => {
    const config = AI_ACTIONS[action]
    if (config.requireContent && !content.trim()) return toastError('请先写一些内容')

    setAiAction(action)
    const res = await config.run(title, content)
    setAiAction(null)
    if (res.code !== CODE.SUCCESS) return toastError(res.message || `${config.modal.title}失败`)
    setAiModal({ visible: true, suggestion: res.data?.text || '', ...config.modal })
  }

  const handleAiAdopt = (text: string, action: 'replace' | 'append') => {
    setContent((prev) => (action === 'replace' ? text : prev ? `${prev}\n\n${text}` : text))
    setAiModal(AI_MODAL_CLOSED)
    Taro.showToast({ title: '已采纳', icon: 'success', duration: 1000 })
  }

  const hasScheduled = !!scheduledDate

  return (
    <View className='letter-compose-page'>
      {envelopeAnim && <View className='envelope-anim'>✉️</View>}

      {/* 返回按钮 */}
      <View className='compose-back-btn' onClick={() => Taro.navigateBack()}>
        <Text className='compose-back-icon'>←</Text>
      </View>

      {/* 格式选择 */}
      <View className='compose-format-bar'>
        <View
          className={`compose-format-btn ${format === 'letter' ? 'active' : ''}`}
          onClick={() => setFormat('letter')}
        >
          <Text className='compose-format-icon'>✉️</Text>
          <Text className='compose-format-text'>信件</Text>
        </View>
        <View
          className={`compose-format-btn ${format === 'poem' ? 'active' : ''}`}
          onClick={() => setFormat('poem')}
        >
          <Text className='compose-format-icon'>📜</Text>
          <Text className='compose-format-text'>诗歌</Text>
        </View>
      </View>

      {/* 标题 */}
      <View className='compose-title-area'>
        <Input
          className='compose-title-input'
          placeholder={format === 'letter' ? '给 TA 的信 · 标题' : '诗的名字'}
          value={title}
          onInput={(e) => setTitle(e.detail.value)}
          maxlength={60}
        />
      </View>

      {/* AI 操作栏 */}
      {format === 'letter' ? (
        <View className='compose-ai-bar compose-ai-bar-letter'>
          <AiButton loading={aiAction === 'polish'} text='润色' onClick={() => runAi('polish')} />
          <AiButton loading={aiAction === 'start'} text='写开头' onClick={() => runAi('start')} />
          <AiButton loading={aiAction === 'tone'} text='语气检查' onClick={() => runAi('tone')} />
        </View>
      ) : (
        <View className='compose-ai-bar compose-ai-bar-poem'>
          <AiButton loading={aiAction === 'poem'} text='AI 生成诗歌' onClick={() => runAi('poem')} />
        </View>
      )}

      {/* 正文 */}
      <View className='compose-body-area'>
        <Textarea
          className={format === 'letter' ? 'compose-body-input' : 'compose-poem-input'}
          placeholder={format === 'letter'
            ? '亲爱的 TA：\n\n在这里写下你想说的话...'
            : '把心意分行写下\n像风轻抚花瓣\n像月光洒在窗台...'}
          value={content}
          onInput={(e) => setContent(e.detail.value)}
          autoHeight
        />
      </View>

      {/* 底部工具栏 */}
      <View className='compose-footer'>
        <View className='compose-tools'>
          <Picker mode='date' value={scheduledDate} onChange={(e) => setScheduledDate(e.detail.value)}>
            <View className={`compose-tool-btn ${hasScheduled ? 'active' : ''}`}>
              <Text className='compose-tool-icon'>📅</Text>
              <Text className='compose-tool-text'>{scheduledDate || '日期'}</Text>
            </View>
          </Picker>

          <Picker mode='time' value={scheduledTime} onChange={(e) => setScheduledTime(e.detail.value)}>
            <View className={`compose-tool-btn ${hasScheduled ? 'active' : ''}`}>
              <Text className='compose-tool-icon'>⏰</Text>
              <Text className='compose-tool-text'>{scheduledTime}</Text>
            </View>
          </Picker>

          {hasScheduled && (
            <View className='compose-tool-clear' onClick={() => setScheduledDate('')}>
              <Text className='compose-tool-clear-text'>清除</Text>
            </View>
          )}
        </View>

        <View
          className={`compose-send-btn ${!title.trim() || !content.trim() || sending ? 'disabled' : ''}`}
          onClick={handleSend}
        >
          <Text className='compose-send-text'>
            {sending ? '发送中...' : hasScheduled ? '定时发送' : '发送'}
          </Text>
        </View>
      </View>

      {/* AI 建议弹窗 */}
      <AiSuggestionModal
        visible={aiModal.visible}
        title={aiModal.title}
        icon={aiModal.icon}
        hint={aiModal.hint}
        mode={aiModal.mode}
        suggestion={aiModal.suggestion}
        onClose={() => setAiModal(AI_MODAL_CLOSED)}
        onAdopt={handleAiAdopt}
      />
    </View>
  )
}
