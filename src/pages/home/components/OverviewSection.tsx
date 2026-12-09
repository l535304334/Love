import { View, Text } from '@tarojs/components'
import type { LetterItem, NoteItem, TodayCheckin } from '../../../types/models'

interface MoodView {
  emoji: string
  mood: string
  activity: string
}

interface UnreadView {
  notes: number
  letters: number
  pickups: number
  memos: number
  total: number
}

interface OverviewSectionProps {
  collapsed: boolean
  onToggle: () => void
  recentNotes: NoteItem[]
  recentLetter: LetterItem | null
  mood: MoodView | null
  todayCheckins: TodayCheckin[]
  unread: UnreadView
  userId: string | null
  partnerNickname: string
  partnerGender: 'female' | 'male' | null
  /** 点击条目跳转；游客模式不传（静态展示） */
  onNavigate?: (url: string) => void
}

/** 首页「速览」折叠区：最近留言 / 对方心情 / 最近书信 / 未读汇总 / 今日打卡 */
export default function OverviewSection({
  collapsed,
  onToggle,
  recentNotes,
  recentLetter,
  mood,
  todayCheckins,
  unread,
  userId,
  partnerNickname,
  partnerGender,
  onNavigate,
}: OverviewSectionProps) {
  const partnerLabel = partnerGender === 'female' ? '她' : partnerGender === 'male' ? '他' : 'TA'
  const navigate = (url: string) => onNavigate?.(url)
  const isEmpty =
    unread.total === 0 && recentNotes.length === 0 && !mood && !recentLetter

  return (
    <View className='collapsible-section'>
      <View className='collapsible-header' onClick={onToggle}>
        <Text className='collapsible-title'>
          速览 {unread.total > 0 ? `(${unread.total})` : ''}
        </Text>
        <Text className='collapsible-indicator'>{collapsed ? '展开' : '收起'}</Text>
      </View>

      {!collapsed ? (
        <View className='collapsible-body'>
          {/* 最近留言 */}
          {recentNotes.length > 0 && (
            <View className='recent-section'>
              <Text className='recent-section-title'>最近留言</Text>
              {recentNotes.map((note) => {
                const isMine = note.senderId === userId
                const senderName = isMine ? '我' : partnerNickname || 'TA'
                return (
                  <View
                    key={note._id}
                    className='recent-note-item'
                    onClick={() => navigate('/pages/mailbox/index')}
                  >
                    <Text className='recent-note-avatar'>
                      {isMine ? '我' : partnerLabel}
                    </Text>
                    <View className='recent-note-content'>
                      <Text className='recent-note-sender'>{senderName}</Text>
                      <Text className='recent-note-text' numberOfLines={1}>{note.content}</Text>
                    </View>
                  </View>
                )
              })}
            </View>
          )}

          {/* 对方心情动态 */}
          {mood && (
            <View className='recent-section'>
              <Text className='recent-section-title'>{partnerLabel} 的心情</Text>
              <View
                className='recent-mood-item'
                onClick={() => navigate('/pages/my-today/index')}
              >
                <Text className='recent-mood-emoji'>{mood.emoji}</Text>
                <View className='recent-mood-content'>
                  <Text className='recent-mood-text'>{mood.mood}</Text>
                  {mood.activity ? (
                    <Text className='recent-mood-activity'>正在：{mood.activity}</Text>
                  ) : null}
                </View>
              </View>
            </View>
          )}

          {/* 最近书信 */}
          {recentLetter && (
            <View className='recent-section'>
              <Text className='recent-section-title'>最近书信</Text>
              <View
                className='recent-letter-item'
                onClick={() => navigate('/pages/mailbox/index')}
              >
                <Text className='recent-letter-icon'>✉️</Text>
                <View className='recent-letter-content'>
                  <Text className='recent-letter-title'>{recentLetter.title}</Text>
                  <Text className='recent-letter-format'>
                    {recentLetter.format === 'poem' ? '诗歌' : '信件'}
                  </Text>
                </View>
              </View>
            </View>
          )}

          {/* 未读汇总 */}
          <View className='unread-list'>
            {unread.notes > 0 && (
              <View className='unread-item'>
                <Text className='unread-icon'>💬</Text>
                <Text className='unread-text'>留言 {unread.notes}</Text>
              </View>
            )}
            {unread.letters > 0 && (
              <View className='unread-item'>
                <Text className='unread-icon'>✉️</Text>
                <Text className='unread-text'>书信 {unread.letters}</Text>
              </View>
            )}
            {unread.pickups > 0 && (
              <View className='unread-item'>
                <Text className='unread-icon'>📦</Text>
                <Text className='unread-text'>取件 {unread.pickups}</Text>
              </View>
            )}
            {unread.memos > 0 && (
              <View className='unread-item'>
                <Text className='unread-icon'>📝</Text>
                <Text className='unread-text'>备忘 {unread.memos}</Text>
              </View>
            )}
            {isEmpty && (
              <Text className='unread-empty'>暂无动态，去给TA留言吧 ✨</Text>
            )}
          </View>

          {/* 打卡速览 */}
          {todayCheckins.length > 0 && (
            <View className='checkin-section'>
              <Text className='checkin-section-title'>{partnerLabel} 今日打卡</Text>
              <View className='checkin-preview'>
                {todayCheckins.map((c) => (
                  <View key={c.itemId} className='checkin-tag'>
                    <Text className='checkin-tag-icon'>{c.icon}</Text>
                    <Text className='checkin-tag-text'>{c.itemName}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}
        </View>
      ) : null}
    </View>
  )
}
