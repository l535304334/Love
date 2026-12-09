import { View, Text } from '@tarojs/components'
import type { LetterItem } from '../types'
import { isReadByMe, formatTime } from '../types'

interface LettersTabProps {
  letters: LetterItem[]
  lettersLoading: boolean
  onLetterClick: (letter: LetterItem) => void
  onNewLetter: () => void
  onDeleteRequest: (collection: string, id: string, label: string) => void
}

export default function LettersTab({
  letters,
  lettersLoading,
  onLetterClick,
  onNewLetter,
  onDeleteRequest,
}: LettersTabProps) {
  return (
    <View>
      {lettersLoading ? (
        <View className='mailbox-empty'>
          <Text className='mailbox-empty-text'>加载中...</Text>
        </View>
      ) : (
        <>
          <View className='letters-list'>
            {letters.length === 0 ? (
              <View className='mailbox-empty'>
                <View className='mailbox-empty-icon'>✉️</View>
                <Text className='mailbox-empty-text'>还没有书信</Text>
                <Text className='mailbox-empty-hint'>写下第一封给 TA 的信吧{'\n'}见字如面，纸短情长</Text>
                <View className='mailbox-empty-btn' onClick={onNewLetter}>
                  <Text className='mailbox-empty-btn-icon'>✎</Text>
                  <Text className='mailbox-empty-btn-text'>写一封</Text>
                </View>
              </View>
            ) : (
              letters.map((letter) => {
                const readByMe = isReadByMe(letter)
                return (
                  <View
                    key={letter._id}
                    className='letter-card'
                    onClick={() => onLetterClick(letter)}
                    onLongPress={() => onDeleteRequest('letters', letter._id, '书信')}
                  >
                    <View className='letter-card-header'>
                      <Text className='letter-card-title'>{letter.title}</Text>
                      <Text className='letter-card-format'>
                        {letter.format === 'poem' ? '诗歌' : '信件'}
                      </Text>
                    </View>
                    <Text className='letter-card-preview'>{letter.content}</Text>
                    <View className='letter-card-footer'>
                      <Text className='letter-card-time'>{formatTime(letter.createdAt)}</Text>
                      {!readByMe && <View className='letter-card-unread' />}
                    </View>
                  </View>
                )
              })
            )}
          </View>

          <View className='letter-add-btn' onClick={onNewLetter}>
            <Text className='letter-add-icon'>✎</Text>
          </View>
        </>
      )}
    </View>
  )
}
