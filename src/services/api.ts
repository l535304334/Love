/**
 * 云函数 API 层：每个云函数一个类型化入口
 *
 * 页面禁止直接 Taro.cloud.callFunction —— 统一从这里调用，
 * 请求参数与响应类型在此单点约定（与 cloudfunctions/ 的契约一一对应）。
 */
import { callCloud } from './cloud'
import type {
  AiResultData,
  ListData,
  LoginData,
  PairResultData,
  PartnerCheckinsData,
  PartnerInfoData,
  PartnerMoodData,
  TodayCoursesData,
  UnreadCountData,
  UserProfileData,
  WeatherResultData,
} from '../types/cloud'
import type {
  AnniversaryItem,
  KnowledgeArticle,
  LetterItem,
  MemoItem,
  NoteItem,
  PeriodRecord,
  PickupItem,
} from '../types/models'

// ══════════════ 账号 / 配对 ══════════════

export const login = (code?: string) =>
  callCloud<LoginData>('login', code ? { code } : undefined)

export interface SaveProfilePayload {
  nickname?: string
  city?: string
  birthday?: string | null
  gender?: 'female' | 'male' | null
  avatar?: string
  togetherDate?: string | null
  nextMeetDate?: string | null
  nextMeetInfo?: string | null
}

export interface SaveProfileResult {
  userId?: string
  pairId?: string | null
  nickname?: string
  city?: string
  birthday?: string | null
  gender?: 'female' | 'male' | null
  togetherDate?: string | null
  partner?: {
    partnerId: string
    partnerNickname: string
    partnerCity: string
    partnerGender?: 'female' | 'male' | null
    partnerAvatar?: string
  } | null
}

export const saveProfile = (payload: SaveProfilePayload) =>
  callCloud<SaveProfileResult>('saveProfile', { ...payload })

export const getUserProfile = () => callCloud<UserProfileData>('getUserProfile')

export const generatePairCode = () =>
  callCloud<{ code: string; pairId: string; codeExpireAt?: string | number }>('generatePairCode')

export const joinPair = (code: string) => callCloud<PairResultData>('joinPair', { code })

// ══════════════ 信箱（getMailbox 聚合查询）══════════════

export type MailboxTab = 'notes' | 'letters' | 'pickups' | 'memos'

interface MailboxListMap {
  notes: NoteItem
  letters: LetterItem
  pickups: PickupItem
  memos: MemoItem
}

export const getMailboxList = <K extends MailboxTab>(tab: K, pairId: string) =>
  callCloud<ListData<MailboxListMap[K]>>('getMailbox', { action: 'list', tab, pairId })

export const getUnreadCount = (pairId: string) =>
  callCloud<UnreadCountData>('getMailbox', { action: 'unreadCount', pairId })

export const getLetter = (letterId: string) =>
  callCloud<{ letter: LetterItem }>('getMailbox', { action: 'getLetter', letterId })

export const getPartnerMood = () =>
  callCloud<PartnerMoodData>('getMailbox', { action: 'getPartnerMood' })

export const getPartnerCheckins = () =>
  callCloud<PartnerCheckinsData>('getMailbox', { action: 'getPartnerCheckins' })

export const getTodayCourses = (dayOfWeek: number) =>
  callCloud<TodayCoursesData>('getMailbox', { action: 'getTodayCourses', dayOfWeek })

export const getPartnerInfo = () =>
  callCloud<PartnerInfoData | null>('getMailbox', { action: 'getPartnerInfo' })

export const getAnniversaries = () =>
  callCloud<ListData<AnniversaryItem>>('getMailbox', { action: 'getAnniversaries' })

// ══════════════ 消息写入 ══════════════

export const sendNote = (pairId: string, content: string) =>
  callCloud<{ noteId: string }>('sendNote', { pairId, content })

export interface SendLetterPayload {
  pairId: string
  format: 'letter' | 'poem'
  title: string
  content: string
  scheduledAt?: string | null
}

export const sendLetter = (payload: SendLetterPayload) =>
  callCloud<{ letterId: string }>('sendLetter', { ...payload })

export interface PickupPayload {
  pickupId?: string
  type: string
  address?: string
  pickupTime?: string | null
  itemContent?: string
  warmTip?: string
  description?: string
}

export const createPickup = (payload: PickupPayload) =>
  callCloud<{ pickupId: string }>('createPickup', { ...payload })

export interface MemoPayload {
  memoId?: string
  title: string
  description?: string
  remindAt?: string | null
}

export const createMemo = (payload: MemoPayload) =>
  callCloud<{ memoId: string }>('createMemo', { ...payload })

// ── updateMessage 聚合操作 ──

export type MessageCollection = 'notes' | 'letters' | 'pickup_reminders' | 'memos'

export const markMessageRead = (collection: MessageCollection, messageId: string) =>
  callCloud('updateMessage', { action: 'markRead', collection, messageId })

export const deleteMessage = (collection: MessageCollection, messageId: string) =>
  callCloud('updateMessage', { action: 'delete', collection, messageId })

export const markAllMessagesRead = (collection: MessageCollection, pairId: string) =>
  callCloud('updateMessage', { action: 'markAllRead', collection, pairId })

export const togglePickupStatus = (messageId: string) =>
  callCloud<{ status: 'pending' | 'done' }>('updateMessage', { action: 'togglePickup', messageId })

export const toggleMemoDone = (messageId: string) =>
  callCloud<{ done: boolean }>('updateMessage', { action: 'toggleMemo', messageId })

export const editNote = (messageId: string, content: string) =>
  callCloud('updateMessage', { action: 'editNote', messageId, content })

export const migrateReadState = () => callCloud('migrateReadState')

// ══════════════ 通用记录 CRUD（manageRecord）══════════════

export type RecordCollection =
  | 'memos'
  | 'photos'
  | 'anniversaries'
  | 'wishes'
  | 'pickup_reminders'
  | 'together_records'

export const getRecord = <T>(collection: RecordCollection, id: string) =>
  callCloud<T>('manageRecord', { action: 'get', collection, id })

export const addRecord = (collection: RecordCollection, data: Record<string, unknown>) =>
  callCloud<{ _id: string }>('manageRecord', { action: 'add', collection, data })

export const updateRecord = (collection: RecordCollection, id: string, data: Record<string, unknown>) =>
  callCloud('manageRecord', { action: 'update', collection, id, data })

export const deleteRecord = (collection: RecordCollection, id: string) =>
  callCloud('manageRecord', { action: 'delete', collection, id })

// ══════════════ 心情 / 经期 / 天气 ══════════════

export const saveMood = (emoji: string, mood: string, activity: string) =>
  callCloud<{ moodId: string; createdAt: number }>('saveMood', { emoji, mood, activity })

export const deleteMood = (moodId: string) =>
  callCloud('saveMood', { action: 'delete', moodId })

export const cleanupMoods = () => callCloud('saveMood', { action: 'cleanup' })

export const listPeriods = () =>
  callCloud<ListData<PeriodRecord>>('updatePeriod', { action: 'list' })

export interface SavePeriodPayload {
  recordId?: string
  startDate?: string
  endDate?: string
  symptoms?: string
}

export const savePeriod = (payload: SavePeriodPayload) =>
  callCloud<{ recordId?: string }>('updatePeriod', { ...payload })

export const deletePeriod = (recordId: string) =>
  callCloud('updatePeriod', { action: 'delete', recordId })

export const addPeriodNote = (recordId: string, notes: string) =>
  callCloud('updatePeriod', { action: 'addNote', recordId, notes })

export const getWeather = (city: string) =>
  callCloud<WeatherResultData>('getWeather', { city })

// ══════════════ AI 能力 ══════════════

export const aiPolishLetter = (content: string) =>
  callCloud<AiResultData>('aiPolishLetter', { action: 'polish', content })

export const aiStartLetter = (title: string) =>
  callCloud<AiResultData>('aiPolishLetter', { action: 'start', content: title })

export const aiCheckTone = (content: string) =>
  callCloud<AiResultData>('aiCheckTone', { content })

export const aiGeneratePoem = (keywords: string) =>
  callCloud<AiResultData>('aiGeneratePoem', { keywords })

export const aiExtractMemo = (text: string, currentTime: string) =>
  callCloud<{ title?: string; description?: string; remindAt?: string | null }>('aiExtractMemo', { text, currentTime })

export const aiSuggestCheckin = (existingItems: string, stats = '') =>
  callCloud<AiResultData>('aiSuggestCheckin', { existingItems, stats })

export const aiSuggestWish = (records = '') =>
  callCloud<AiResultData>('aiSuggestWish', { records })

export const aiHealthAdvice = (periodData: string) =>
  callCloud<AiResultData>('aiHealthAdvice', { periodData })

export const aiArticleList = () =>
  callCloud<ListData<KnowledgeArticle>>('aiGenerateArticle', { action: 'list' })

export const aiArticleDetail = (articleId: string) =>
  callCloud<{ article: KnowledgeArticle }>('aiGenerateArticle', { action: 'detail', articleId })

export const aiArticleRegenerate = () =>
  callCloud<ListData<KnowledgeArticle>>('aiGenerateArticle', { action: 'regenerate' })

export const aiGenerateReport = (reportData: Record<string, unknown>, type: string) =>
  callCloud<AiResultData>('aiGenerateReport', { reportData, type })
