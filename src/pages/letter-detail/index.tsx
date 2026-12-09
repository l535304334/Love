import { useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import { useUserStore } from '../../stores/useUserStore'
import { getLetter, markMessageRead } from '../../services/api'
import { ok } from '../../services/cloud'
import type { LetterItem } from '../../types/models'
import './index.scss'

function formatDate(timestamp: number): string {
  const d = new Date(timestamp)
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`
}

export default function LetterDetail() {
  const [loading, setLoading] = useState(true)
  const [letter, setLetter] = useState<LetterItem | null>(null)

  useLoad(async () => {
    const letterId = Taro.getCurrentInstance().router?.params?.id
    if (!letterId) {
      setLoading(false)
      return
    }
    // 通过云函数读取书信（admin 权限绕过 _openid 限制）
    const res = await getLetter(letterId)
    setLoading(false)
    if (!ok(res) || !res.data.letter) return
    setLetter(res.data.letter)

    // 仅接收方查看时标记为已读
    const userId = useUserStore.getState().userId
    if (res.data.letter.senderId && res.data.letter.senderId !== userId) {
      markMessageRead('letters', letterId)
    }
  })

  if (loading) {
    return (
      <View className='letter-detail-page'>
        <View className='detail-loading'>加载中...</View>
      </View>
    )
  }

  if (!letter) {
    return (
      <View className='letter-detail-page'>
        <View className='detail-loading'>书信不存在</View>
      </View>
    )
  }

  return (
    <View className='letter-detail-page'>
      <View className='detail-back-btn' onClick={() => Taro.navigateBack()}>
        <Text className='detail-back-icon'>←</Text>
      </View>
      <View className='detail-format-badge'>
        {letter.format === 'poem' ? '诗歌' : '信件'}
      </View>
      <Text className='detail-title'>{letter.title}</Text>
      <Text className='detail-meta'>{formatDate(letter.createdAt)}</Text>
      <View className='detail-divider' />
      <Text className={letter.format === 'poem' ? 'detail-content--poem' : 'detail-content'}>
        {letter.content}
      </Text>
    </View>
  )
}
