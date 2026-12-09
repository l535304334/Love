import { useUserStore } from '../../stores/useUserStore'

// 消息数据模型统一定义在 src/types/models.ts，此处仅保留页面特有类型与工具
export type { NoteItem, LetterItem, PickupItem, MemoItem } from '../../types/models'
import type { NoteItem, LetterItem } from '../../types/models'

export interface DeleteTarget {
  collection: string
  id: string
  label: string
}

export type MailboxTabKey = 'home' | 'notes' | 'letters' | 'pickups' | 'memos'

export interface TabEntry {
  key: Exclude<MailboxTabKey, 'home'>
  label: string
}

export const TABS: TabEntry[] = [
  { key: 'notes', label: '留言' },
  { key: 'letters', label: '书信' },
  { key: 'pickups', label: '取件提醒' },
  { key: 'memos', label: '备忘录' },
]

// ── 判断是否已读（兼容 readBy 数组和旧 isRead）──

export function isReadByMe(item: NoteItem | LetterItem): boolean {
  const userId = useUserStore.getState().userId
  if (!userId) return true
  if (Array.isArray(item.readBy)) {
    return item.readBy.includes(userId)
  }
  // 旧字段兼容：isRead=true 表示接收方已读
  return item.isRead === true || item.senderId === userId
}

// 判断对方是否已读我的消息（发送者视角）
export function isReadByPartner(item: NoteItem | LetterItem): boolean {
  const partnerId = useUserStore.getState().partnerId
  if (!partnerId) return false
  if (Array.isArray(item.readBy)) {
    return item.readBy.includes(partnerId)
  }
  // 旧字段兼容
  return item.isRead === true
}

// ── 工具函数（日期格式化统一从 src/utils/date 导入）──
export { formatTimeMD as formatTime } from '../../utils/date'
