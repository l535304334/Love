import { View, Text, ScrollView, Input, Image } from '@tarojs/components'
import { useUserStore } from '../../../stores/useUserStore'
import type { NoteItem } from '../types'
import { isReadByMe, isReadByPartner, formatTime } from '../types'

interface NotesTabProps {
  notes: NoteItem[]
  noteInput: string
  sending: boolean
  notesLoading: boolean
  refreshing: boolean
  onNoteInput: (e: { detail: { value: string } }) => void
  onSendNote: () => void
  onEditNote: (note: NoteItem) => void
  onDeleteRequest: (collection: string, id: string, label: string) => void
  onRefresh: () => void
}

export default function NotesTab({
  notes,
  noteInput,
  sending,
  notesLoading,
  refreshing,
  onNoteInput,
  onSendNote,
  onEditNote,
  onDeleteRequest,
  onRefresh,
}: NotesTabProps) {
  const userStore = useUserStore.getState()
  const userId = userStore.userId
  const myNickname = userStore.nickname || '我'
  const partnerNickname = userStore.partnerNickname || 'TA'
  const myAvatar = userStore.avatar
  const partnerAvatar = userStore.partnerAvatar

  return (
    <View className='notes-area'>
      <ScrollView
        className='notes-list'
        scrollY
        refresherEnabled
        refresherTriggered={refreshing}
        onRefresherRefresh={onRefresh}
        refresherDefaultStyle='black'
      >
        {notesLoading ? (
          <View className='mailbox-empty'>
            <Text className='mailbox-empty-text'>加载中...</Text>
          </View>
        ) : notes.length === 0 ? (
          <View className='mailbox-empty'>
            <View className='mailbox-empty-icon'>💬</View>
            <Text className='mailbox-empty-text'>还没有留言</Text>
            <Text className='mailbox-empty-hint'>在下方写下第一句想说的话给 TA 吧</Text>
          </View>
        ) : (
          <View className='notes-cards'>
            {notes.map((note) => {
              const isSelf = note.senderId === userId
              const readByMe = isReadByMe(note)
              const readByPartner = isReadByPartner(note)
              const avatar = isSelf ? myAvatar : partnerAvatar
              const name = isSelf ? myNickname : partnerNickname
              return (
                <View
                  key={note._id}
                  className={`note-card ${isSelf ? 'note-card--self' : 'note-card--partner'}`}
                  onLongPress={() => onDeleteRequest('notes', note._id, '留言')}
                >
                  <View className='note-card-header'>
                    <View className='note-card-author'>
                      {avatar ? (
                        <Image className='note-card-avatar' src={avatar} mode='aspectFill' />
                      ) : (
                        <View className='note-card-avatar note-card-avatar--placeholder'>
                          <Text className='note-card-avatar-text'>{name.slice(0, 1)}</Text>
                        </View>
                      )}
                      <Text className='note-card-name'>{name}</Text>
                      {!isSelf && !readByMe && <View className='note-card-unread-dot' />}
                    </View>
                    <Text className='note-card-time'>{formatTime(note.createdAt)}</Text>
                  </View>
                  <Text className='note-card-content'>{note.content}</Text>
                  {isSelf && (
                    <View className='note-card-actions'>
                      <View
                        className='note-card-edit-btn'
                        onClick={(e) => { e.stopPropagation(); onEditNote(note) }}
                      >
                        <Text className='note-card-edit-icon'>✎</Text>
                        <Text className='note-card-edit-text'>编辑</Text>
                      </View>
                      <Text className='note-card-tick'>{readByPartner ? '对方已读' : '对方未读'}</Text>
                    </View>
                  )}
                </View>
              )
            })}
          </View>
        )}
      </ScrollView>

      <View className='notes-input-area'>
        <View className='notes-input-wrap'>
          <Input
            className='notes-input'
            placeholder='留一句便签给 TA...'
            value={noteInput}
            onInput={onNoteInput}
            confirmType='send'
            onConfirm={onSendNote}
            maxlength={500}
          />
        </View>
        <View
          className={`notes-send-btn ${!noteInput.trim() || sending ? 'disabled' : ''}`}
          onClick={onSendNote}
        >
          <Text className='notes-send-icon'>↑</Text>
        </View>
      </View>
    </View>
  )
}
