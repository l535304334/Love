// us 页面各 Tab 共享的类型与常量
// 数据模型类型从 src/types/models.ts 导入，此处仅保留页面特有类型

export type {
  CheckinItem,
  CheckinRecord,
  AnniversaryItem,
  WishItem,
  PhotoItem,
  TogetherRecord,
  AnniversaryType,
} from '../../../types/models'

// Tab 配置
export interface TabConfig {
  key: string
  label: string
}

export const TABS: TabConfig[] = [
  { key: 'checkins', label: '打卡' },
  { key: 'anniversaries', label: '纪念日' },
  { key: 'wishes', label: '愿望' },
  { key: 'photos', label: '相册' },
  { key: 'together', label: '一起' },
]

// Emoji 选择列表
export const EMOJI_LIST = [
  '❤️', '💪', '📖', '🏃', '🧘', '🎨', '🎵', '🌅',
  '🍳', '☕', '💧', '🥗', '🧠', '🌿', '🎯', '✨',
]

// Tab 标识符联合类型，用于 switch 与比较
export type TabKey = 'checkins' | 'anniversaries' | 'wishes' | 'photos' | 'together'
