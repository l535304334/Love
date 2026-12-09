// 数据模型从共享类型导入（src/types/models.ts），此处仅保留页面特有类型
import type { KnowledgeArticle, NotificationSettings, PeriodRecord } from '../../types/models'
export type { KnowledgeArticle, NotificationSettings, PeriodRecord }

export type CareView = 'home' | 'period' | 'alerts' | 'articles'

export interface PeriodStatus {
  text: string
  days: number
}
