import { useCallback, useState } from 'react'
import { View, Text, ScrollView } from '@tarojs/components'
import Taro, { useDidShow, useShareAppMessage } from '@tarojs/taro'
import { useUserStore } from '../../stores/useUserStore'
import { useUnreadStore } from '../../stores/useUnreadStore'
import { TEMPLATE_IDS } from '../../config/cloud'
import { CODE } from '../../types/cloud'
import {
  deleteMessage,
  editNote,
  getMailboxList,
  getUnreadCount,
  markMessageRead,
  sendNote,
  toggleMemoDone,
  togglePickupStatus,
  type MessageCollection,
} from '../../services/api'
import { ok } from '../../services/cloud'
import { hapticLight } from '../../utils/animation'
import { toastError, toastSuccess } from '../../utils/toast'
import { useTabPage } from '../../hooks/useTabPage'
import { usePullRefresh } from '../../hooks/usePullRefresh'
import NetworkBanner from '../../components/NetworkBanner/index'
import GuestPlaceholder from '../../components/GuestPlaceholder/index'
import NotesTab from './components/NotesTab'
import LettersTab from './components/LettersTab'
import PickupsTab from './components/PickupsTab'
import MemosTab from './components/MemosTab'
import HomeTab from './components/HomeTab'
import DeleteModal from './components/DeleteModal'
import type { DeleteTarget, MailboxTabKey } from './types'
import type { LetterItem, MemoItem, NoteItem, PickupItem } from '../../types/models'
import { TABS, isReadByMe } from './types'
import './index.scss'

export default function Mailbox() {
  const isGuest = useUserStore((s) => s.isGuest)

  const [currentTab, setCurrentTab] = useState<MailboxTabKey>('home')
  const [notes, setNotes] = useState<NoteItem[]>([])
  const [noteInput, setNoteInput] = useState('')
  const [sending, setSending] = useState(false)
  // 游客不加载云端数据，各列表 loading 直接置 false
  const [notesLoading, setNotesLoading] = useState(() => !useUserStore.getState().isGuest)
  const [letters, setLetters] = useState<LetterItem[]>([])
  const [lettersLoading, setLettersLoading] = useState(() => !useUserStore.getState().isGuest)
  const [pickups, setPickups] = useState<PickupItem[]>([])
  const [pickupsLoading, setPickupsLoading] = useState(() => !useUserStore.getState().isGuest)
  const [memos, setMemos] = useState<MemoItem[]>([])
  const [memosLoading, setMemosLoading] = useState(() => !useUserStore.getState().isGuest)
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null)
  const [deleting, setDeleting] = useState(false)

  useTabPage(2)

  useShareAppMessage(() => ({
    title: '两地 Love - 见字如面',
    path: '/pages/home/index',
  }))

  // ── 未读数 ──

  const loadUnread = useCallback(async () => {
    const pairId = useUserStore.getState().pairId
    if (!pairId) return
    const res = await getUnreadCount(pairId)
    if (ok(res)) useUnreadStore.getState().setUnread(res.data)
  }, [])

  // ── 列表加载 ──

  const loadTabData = useCallback(async (tab: MailboxTabKey) => {
    const pairId = useUserStore.getState().pairId
    if (!pairId || tab === 'home') return

    if (tab === 'notes') {
      const res = await getMailboxList('notes', pairId)
      setNotesLoading(false)
      if (!ok(res)) return toastError('加载失败，请下拉重试')
      const list = res.data.list.reverse()
      setNotes(list)

      // 批量标记接收方未读留言为已读
      const userId = useUserStore.getState().userId
      const unread = list.filter((n) => n.senderId !== userId && !isReadByMe(n))
      if (unread.length > 0 && userId) {
        await Promise.all(unread.map((n) => markMessageRead('notes', n._id)))
        setNotes((prev) =>
          prev.map((n) =>
            unread.some((u) => u._id === n._id)
              ? { ...n, readBy: [...(n.readBy || []), userId] }
              : n,
          ),
        )
        loadUnread()
      }
      return
    }

    if (tab === 'letters') {
      const res = await getMailboxList('letters', pairId)
      setLettersLoading(false)
      if (!ok(res)) return toastError('加载失败，请下拉重试')
      setLetters(res.data.list)
      return
    }

    if (tab === 'pickups') {
      const res = await getMailboxList('pickups', pairId)
      setPickupsLoading(false)
      if (!ok(res)) return toastError('加载失败，请下拉重试')
      setPickups(res.data.list)
      return
    }

    const res = await getMailboxList('memos', pairId)
    setMemosLoading(false)
    if (!ok(res)) return toastError('加载失败，请下拉重试')
    setMemos(res.data.list)
  }, [loadUnread])

  const { refreshing, onRefresh } = usePullRefresh(
    useCallback(
      () => (currentTab === 'home' ? loadUnread() : loadTabData(currentTab)),
      [currentTab, loadTabData, loadUnread],
    ),
  )

  useDidShow(() => {
    if (useUserStore.getState().isGuest) return
    if (currentTab !== 'home') {
      loadTabData(currentTab)
    } else {
      loadUnread()
    }
  })

  const handleEnterTab = (key: MailboxTabKey) => {
    setCurrentTab(key)
    loadTabData(key)
  }

  const handleBackToHome = () => {
    setCurrentTab('home')
    loadUnread()
  }

  // ── 留言 ──

  const handleEditNote = (note: NoteItem) => {
    hapticLight()
    Taro.showModal({
      title: '编辑留言',
      editable: true,
      content: note.content,
      placeholderText: '修改留言内容',
      confirmText: '保存',
      cancelText: '取消',
      success: async (res: { confirm: boolean; content?: string }) => {
        if (!res.confirm) return
        const newContent = (res.content || '').trim()
        if (!newContent) return toastError('内容不能为空')
        if (newContent === note.content) return
        const r = await editNote(note._id, newContent)
        if (r.code !== CODE.SUCCESS) return toastError(r.message || '编辑失败')
        setNotes((prev) => prev.map((n) => (n._id === note._id ? { ...n, content: newContent } : n)))
        toastSuccess('已更新', 800)
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Taro API: showModal editable 类型定义不完整
    } as any)
  }

  const handleSendNote = async () => {
    const content = noteInput.trim()
    if (!content || sending) return

    const { userId, pairId } = useUserStore.getState()
    if (!userId || !pairId) return

    hapticLight()

    // 乐观更新：先添加到 UI（发送者已在 readBy 中）
    const tempId = 'temp_' + Date.now()
    const optimisticNote: NoteItem = {
      _id: tempId,
      senderId: userId,
      content,
      readBy: [userId],
      createdAt: Date.now(),
    }
    setNotes((prev) => [...prev, optimisticNote])
    setNoteInput('')
    setSending(true)

    // 请求订阅消息授权（授权失败静默降级）
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Taro API: requestSubscribeMessage 类型定义不完整
      await Taro.requestSubscribeMessage({ tmplIds: [TEMPLATE_IDS.NOTE] } as any)
    } catch (_e) { /* 忽略 */ }

    const res = await sendNote(pairId, content)
    setSending(false)
    if (ok(res)) {
      const noteId = res.data.noteId
      setNotes((prev) => prev.map((n) => (n._id === tempId ? { ...n, _id: noteId } : n)))
    } else {
      // 回滚乐观更新
      setNotes((prev) => prev.filter((n) => n._id !== tempId))
      setNoteInput(content)
      toastError(res.message || '发送失败')
    }
  }

  // ── 取件 / 备忘 ──

  const handlePickupStatusToggle = async (item: PickupItem) => {
    const res = await togglePickupStatus(item._id)
    if (!ok(res)) return toastError('操作失败')
    const status = res.data.status
    setPickups((prev) => prev.map((p) => (p._id === item._id ? { ...p, status } : p)))
    loadUnread()
  }

  const handleMemoToggle = async (item: MemoItem) => {
    const res = await toggleMemoDone(item._id)
    if (!ok(res)) return toastError('操作失败')
    const done = res.data.done
    setMemos((prev) => prev.map((m) => (m._id === item._id ? { ...m, done } : m)))
    loadUnread()
  }

  // ── 删除（per-user 软删除）──

  const handleDeleteRequest = (collection: string, id: string, label: string) => {
    hapticLight()
    setDeleteTarget({ collection, id, label })
  }

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    const res = await deleteMessage(deleteTarget.collection as MessageCollection, deleteTarget.id)
    setDeleting(false)
    if (res.code !== CODE.SUCCESS) return toastError(res.message || '删除失败')

    const { id, collection } = deleteTarget
    setDeleteTarget(null)
    if (collection === 'notes') setNotes((prev) => prev.filter((n) => n._id !== id))
    if (collection === 'letters') setLetters((prev) => prev.filter((l) => l._id !== id))
    if (collection === 'pickup_reminders') setPickups((prev) => prev.filter((p) => p._id !== id))
    if (collection === 'memos') setMemos((prev) => prev.filter((m) => m._id !== id))
    toastSuccess('已删除')
    loadUnread()
  }

  // ── 渲染 ──

  if (isGuest) {
    return (
      <View className='mailbox-page'>
        <NetworkBanner />
        <GuestPlaceholder
          icon='📬'
          title='信箱'
          desc={'登录后可接收和发送留言、书信\n管理取件提醒与备忘录'}
        />
      </View>
    )
  }

  const isHome = currentTab === 'home'

  return (
    <View className='mailbox-page'>
      <NetworkBanner />
      {isHome ? (
        <ScrollView
          className='mailbox-home-scroll'
          refresherEnabled
          refresherTriggered={refreshing}
          onRefresherRefresh={onRefresh}
          refresherDefaultStyle='black'
        >
          <HomeTab onEnterTab={handleEnterTab} />
        </ScrollView>
      ) : (
        <>
          <View className='mailbox-tab-bar'>
            <View className='mailbox-back-btn' onClick={handleBackToHome}>
              <Text className='mailbox-back-icon'>‹</Text>
            </View>
            <View className='mailbox-tabs-inner'>
              {TABS.map((tab) => (
                <View
                  key={tab.key}
                  className={`mailbox-tab-item ${currentTab === tab.key ? 'active' : ''}`}
                  onClick={() => handleEnterTab(tab.key)}
                >
                  <Text className='mailbox-tab-text'>{tab.label}</Text>
                  {currentTab === tab.key && <View className='mailbox-tab-indicator' />}
                </View>
              ))}
            </View>
          </View>

          <View className='mailbox-content'>
            {currentTab === 'notes' && (
              <NotesTab
                notes={notes}
                noteInput={noteInput}
                sending={sending}
                notesLoading={notesLoading}
                refreshing={refreshing}
                onNoteInput={(e) => setNoteInput(e.detail.value)}
                onSendNote={handleSendNote}
                onEditNote={handleEditNote}
                onDeleteRequest={handleDeleteRequest}
                onRefresh={onRefresh}
              />
            )}
            {currentTab === 'letters' && (
              <LettersTab
                letters={letters}
                lettersLoading={lettersLoading}
                onLetterClick={(letter) => Taro.navigateTo({ url: `/pages/letter-detail/index?id=${letter._id}` })}
                onNewLetter={() => Taro.navigateTo({ url: '/pages/letter-compose/index' })}
                onDeleteRequest={handleDeleteRequest}
              />
            )}
            {currentTab === 'pickups' && (
              <PickupsTab
                pickups={pickups}
                pickupsLoading={pickupsLoading}
                onPickupStatusToggle={handlePickupStatusToggle}
                onNewPickup={() => Taro.navigateTo({ url: '/pages/pickup-compose/index' })}
                onEditPickup={(p) => Taro.navigateTo({ url: `/pages/pickup-compose/index?id=${p._id}` })}
                onDeleteRequest={handleDeleteRequest}
              />
            )}
            {currentTab === 'memos' && (
              <MemosTab
                memos={memos}
                memosLoading={memosLoading}
                onMemoToggle={handleMemoToggle}
                onNewMemo={() => Taro.navigateTo({ url: '/pages/memo-compose/index' })}
                onEditMemo={(memo) => Taro.navigateTo({ url: `/pages/memo-compose/index?id=${memo._id}` })}
                onDeleteRequest={handleDeleteRequest}
              />
            )}
          </View>
        </>
      )}

      <DeleteModal
        deleteTarget={deleteTarget}
        deleting={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
      />
    </View>
  )
}
