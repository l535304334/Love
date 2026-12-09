import { useCallback, useEffect, useState } from 'react'
import { View, Text, ScrollView, Input, Picker } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useUserStore } from '../../../stores/useUserStore'
import { MINI_PROGRAM_APPIDS } from '../../../config/cloud'
import type { TogetherRecord } from './types'
import { formatTime, getCountdown } from './utils'
import { addRecord, saveProfile } from '../../../services/api'
import { listTogetherRecords } from '../../../services/db'
import { CODE } from '../../../types/cloud'
import { getTodayString } from '../../../utils/date'
import { confirmDialog } from '../../../utils/dialog'
import { toastError, toastSuccess } from '../../../utils/toast'

interface Props {
  pairId: string
  userId: string
  refreshTrigger: number
}

// 一起 tab：下次见面卡片 + 一起看/听时间线，跳转对应小程序
export default function TogetherTab({ pairId, userId, refreshTrigger }: Props) {
  const [records, setRecords] = useState<TogetherRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [nextMeetDate, setNextMeetDate] = useState('')
  const [nextMeetInfo, setNextMeetInfo] = useState('')
  const [savingMeet, setSavingMeet] = useState(false)

  // loading 仅覆盖首次加载；后续 didShow/操作后的静默刷新不再闪加载态
  const loadData = useCallback(async () => {
    if (!pairId) return
    try {
      const list = await listTogetherRecords(pairId)
      // 同步 store 中的下次见面信息（从 settings 迁移过来）
      const store = useUserStore.getState()
      setRecords(list)
      setNextMeetDate(store.nextMeetDate || '')
      setNextMeetInfo(store.nextMeetInfo || '')
    } catch (err) {
      console.error('[TogetherTab] 加载失败:', err)
    } finally {
      setLoading(false)
    }
  }, [pairId])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 取数 effect：setState 均在 await 之后异步执行，不会级联渲染
    loadData()
  }, [loadData, refreshTrigger])

  const handleAddTogether = async (type: 'watch' | 'listen') => {
    if (!userId || !pairId) return
    const typeLabel = type === 'watch' ? '一起看' : '一起听'

    const modalRes = await Taro.showModal({
      title: typeLabel,
      content: `记录你们${typeLabel}的内容`,
      placeholderText: `输入${typeLabel}的内容（可跳过）`,
      editable: true,
      confirmText: '开始',
      cancelText: '取消',
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Taro API: showModal editable 类型定义不完整
    } as any)
    if (!modalRes.confirm) return

    const content = (modalRes as { confirm: boolean; content?: string }).content || ''

    // 经 manageRecord 记录到数据库（失败静默，不影响跳转）
    const addRes = await addRecord('together_records', { type, content })
    if (addRes.code === CODE.SUCCESS) {
      loadData()
    } else {
      console.error('[TogetherTab] 记录一起失败（不影响跳转）:', addRes.message)
    }

    // 跳转对应小程序
    const appId = type === 'watch' ? MINI_PROGRAM_APPIDS.TENCENT_VIDEO : MINI_PROGRAM_APPIDS.KUGOU_MUSIC
    if (!appId) return toastError('小程序未配置')
    try {
      await Taro.navigateToMiniProgram({ appId })
    } catch (e) {
      console.error('[TogetherTab] 跳转小程序失败:', e)
      Taro.showToast({ title: '跳转失败，请确认已安装该应用', icon: 'none', duration: 2000 })
    }
  }

  const persistMeetInfo = async (date: string, info: string, successMsg: string) => {
    setSavingMeet(true)
    const res = await saveProfile({ nextMeetDate: date || null, nextMeetInfo: info || null })
    setSavingMeet(false)
    if (res.code !== CODE.SUCCESS) return toastError(res.message || '保存失败')
    useUserStore.getState().setMeetInfo(date, info)
    useUserStore.getState().persist()
    toastSuccess(successMsg, 1000)
  }

  const handleSaveMeet = () => persistMeetInfo(nextMeetDate, nextMeetInfo, '已保存')

  const handleClearMeet = async () => {
    const confirmed = await confirmDialog({
      title: '清空见面信息',
      content: '确定清空下次见面的日期和交通信息吗？计划有变时可随时重新设置。',
      confirmText: '清空',
      danger: true,
    })
    if (!confirmed) return
    setNextMeetDate('')
    setNextMeetInfo('')
    await persistMeetInfo('', '', '已清空')
  }

  if (loading) {
    return (
      <View className='us-empty'>
        <Text className='us-empty-text'>加载中...</Text>
      </View>
    )
  }

  const todayStr = getTodayString()
  const meetCountdown = nextMeetDate ? getCountdown(nextMeetDate) : null

  return (
    <View className='together-tab'>
      <ScrollView className='together-scroll' scrollY>
        {/* 下次见面卡片 */}
        <View className={`meet-card ${nextMeetDate ? 'meet-card--active' : ''}`}>
          <View className='meet-card-header'>
            <Text className='meet-card-icon'>🚄</Text>
            <Text className='meet-card-title'>下次见面</Text>
            {meetCountdown !== null && meetCountdown >= 0 && (
              <Text className='meet-card-countdown'>
                {meetCountdown === 0 ? '今天！' : `还有 ${meetCountdown} 天`}
              </Text>
            )}
          </View>

          {nextMeetDate && meetCountdown !== null && meetCountdown >= 0 && (
            <View className='meet-countdown-hero'>
              <View className='meet-countdown-hero-bg' />
              <View className='meet-countdown-hero-content'>
                <Text className='meet-countdown-hero-num'>
                  {meetCountdown === 0 ? '🎉' : meetCountdown}
                </Text>
                <Text className='meet-countdown-hero-label'>
                  {meetCountdown === 0 ? '就是今天啦' : '天后见面'}
                </Text>
              </View>
            </View>
          )}

          <View className='meet-field'>
            <Text className='meet-label'>见面日期</Text>
            <Picker
              mode='date'
              value={nextMeetDate}
              start={todayStr}
              onChange={(e) => setNextMeetDate(e.detail.value)}
            >
              <View className={`meet-date-picker ${!nextMeetDate ? 'placeholder' : ''}`}>
                {nextMeetDate || '选择日期'}
              </View>
            </Picker>
          </View>

          <View className='meet-field'>
            <Text className='meet-label'>交通信息</Text>
            <Input
              className='meet-input'
              placeholder='如：高铁 G123 北京→上海'
              value={nextMeetInfo}
              onInput={(e) => setNextMeetInfo(e.detail.value)}
              maxlength={50}
            />
          </View>

          <View className='meet-actions'>
            <View className={`meet-save-btn ${savingMeet ? 'saving' : ''}`} onClick={handleSaveMeet}>
              <Text className='meet-save-text'>{savingMeet ? '保存中...' : '保存'}</Text>
            </View>
            {(nextMeetDate || nextMeetInfo) && (
              <View className={`meet-clear-btn ${savingMeet ? 'saving' : ''}`} onClick={handleClearMeet}>
                <Text className='meet-clear-text'>清空</Text>
              </View>
            )}
          </View>
        </View>

        {/* 一起记录时间线 */}
        {records.length === 0 ? (
          <View className='us-empty'>
            <View className='us-empty-icon'>🎬</View>
            <Text className='us-empty-text'>还没有一起记录</Text>
            <Text className='us-empty-hint'>一起看部剧、听首歌吧{'\n'}共同的时光最珍贵</Text>
          </View>
        ) : (
          <View className='together-timeline'>
            {records.map((record) => {
              const typeIcon = record.type === 'watch' ? '🎬' : '🎵'
              const typeLabel = record.type === 'watch' ? '一起看' : '一起听'
              return (
                <View key={record._id} className='together-item'>
                  <View className='together-dot' />
                  <View className='together-card'>
                    <View className='together-card-header'>
                      <Text className='together-type-icon'>{typeIcon}</Text>
                      <Text className='together-type-label'>{typeLabel}</Text>
                      <Text className='together-time'>{formatTime(record.createdAt)}</Text>
                    </View>
                    {record.content ? <Text className='together-content'>{record.content}</Text> : null}
                  </View>
                </View>
              )
            })}
          </View>
        )}
      </ScrollView>

      {/* 按钮 */}
      <View className='together-actions'>
        <View className='together-btn watch' onClick={() => handleAddTogether('watch')}>
          <Text className='together-btn-icon'>🎬</Text>
          <Text className='together-btn-label'>一起看</Text>
        </View>
        <View className='together-btn listen' onClick={() => handleAddTogether('listen')}>
          <Text className='together-btn-icon'>🎵</Text>
          <Text className='together-btn-label'>一起听</Text>
        </View>
      </View>
    </View>
  )
}
