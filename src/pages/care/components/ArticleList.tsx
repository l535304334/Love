import { View, Text } from '@tarojs/components'
import { KnowledgeArticle } from '../types'
import { formatDateCN } from '../utils'

interface ArticleListProps {
  articles: KnowledgeArticle[]
  aiLoading: boolean
  onArticleClick: (articleId: string) => void
  onRegenerate: () => void
}

// 知识科普列表
export default function ArticleList(props: ArticleListProps) {
  const { articles, aiLoading, onArticleClick, onRegenerate } = props

  return (
    <View className='care-section'>
      <View className='section-header'>
        <Text className='section-title'>知识科普</Text>
        <Text className='section-action' onClick={onRegenerate}>
          {aiLoading ? '生成中...' : '换一批'}
        </Text>
      </View>

      {articles.length === 0 ? (
        <View className='articles-empty'>
          <Text className='articles-empty-icon'>📚</Text>
          <Text className='articles-empty-text'>暂无科普文章</Text>
        </View>
      ) : (
        <View className='articles-list'>
          {articles.map((article) => (
            <View
              key={article._id}
              className='article-item'
              onClick={() => onArticleClick(article._id)}
            >
              <Text className='article-title'>{article.title}</Text>
              <Text className='article-summary'>
                {(article.summary || article.content || '').slice(0, 50)}
                {(article.summary || article.content || '').length > 50 ? '...' : ''}
              </Text>
              <Text className='article-date'>
                {article.createdAt
                  ? formatDateCN(new Date(article.createdAt).toISOString().slice(0, 10))
                  : ''}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  )
}
