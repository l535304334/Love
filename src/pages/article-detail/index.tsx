import { useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import { aiArticleDetail } from '../../services/api'
import { ok } from '../../services/cloud'
import type { KnowledgeArticle } from '../../types/models'
import './index.scss'

function formatDate(timestamp: number): string {
  const d = new Date(timestamp)
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`
}

export default function ArticleDetail() {
  const [loading, setLoading] = useState(true)
  const [article, setArticle] = useState<KnowledgeArticle | null>(null)

  useLoad(async () => {
    const params = Taro.getCurrentInstance().router?.params || {}
    const articleId = params.id || params.articleId
    if (!articleId) {
      setLoading(false)
      return
    }
    // 通过云函数查询（绕过 _openid 权限限制，文章由云函数 admin 创建）
    const res = await aiArticleDetail(articleId)
    setLoading(false)
    if (ok(res) && res.data.article) setArticle(res.data.article)
  })

  if (loading) {
    return (
      <View className='article-detail-page'>
        <View className='article-loading'>
          <Text className='article-loading-text'>加载中...</Text>
        </View>
      </View>
    )
  }

  if (!article) {
    return (
      <View className='article-detail-page'>
        <View className='article-loading'>
          <Text className='article-loading-text'>文章不存在</Text>
        </View>
      </View>
    )
  }

  return (
    <View className='article-detail-page'>
      <View className='article-card'>
        <Text className='article-title'>{article.title}</Text>
        <Text className='article-date'>{formatDate(article.createdAt)}</Text>
        <View className='article-divider' />
        <Text className='article-content'>{article.content}</Text>
      </View>
    </View>
  )
}
