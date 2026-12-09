import { useState } from 'react'
import { View, Swiper, SwiperItem, Text } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import './index.scss'

const PAGES = [
  {
    icon: '💌',
    title: '写给远方的你',
    desc: '异地恋的每一天，都是一封写不完的情书。\n在这里，用心记录思念。',
  },
  {
    icon: '☀️',
    title: '分享日常',
    desc: '心情、天气、课程、打卡…\n让 TA 参与你的一天。',
  },
  {
    icon: '🤝',
    title: '一起倒数',
    desc: '纪念日、倒计时、愿望清单…\n期待下次见面的那一天。',
  },
]

export default function Guide() {
  const [current, setCurrent] = useState(0)

  useLoad(() => {
    // 已登录用户跳过引导页，直接进首页
    if (Taro.getStorageSync('userId')) {
      Taro.switchTab({ url: '/pages/home/index' })
    }
  })

  const isLast = current === PAGES.length - 1

  return (
    <View className='guide-page'>
      <Swiper
        className='guide-swiper'
        current={current}
        onChange={(e) => setCurrent(e.detail.current)}
        circular={false}
        indicatorDots={false}
        autoplay={false}
      >
        {PAGES.map((page, idx) => (
          <SwiperItem key={idx} className='swiper-slide'>
            <View className='slide-content'>
              <View className='slide-icon'>{page.icon}</View>
              <Text className='slide-title'>{page.title}</Text>
              <Text className='slide-desc'>{page.desc}</Text>
            </View>
          </SwiperItem>
        ))}
      </Swiper>

      {/* 底部区域 */}
      <View className='guide-footer'>
        <View className='guide-dots'>
          {PAGES.map((_, idx) => (
            <View key={idx} className={`guide-dot ${idx === current ? 'active' : ''}`} />
          ))}
        </View>

        {isLast ? (
          <View className='guide-start-btn' onClick={() => Taro.redirectTo({ url: '/pages/login/index' })}>
            <Text className='start-btn-text'>开始使用</Text>
          </View>
        ) : (
          <View className='guide-skip' onClick={() => setCurrent(PAGES.length - 1)}>
            <Text className='skip-text'>跳过</Text>
          </View>
        )}
      </View>
    </View>
  )
}
