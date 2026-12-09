import { memo } from 'react'
import { View, Text } from '@tarojs/components'
import type { WeatherData } from '../../types/models'
import './index.scss'

interface Props {
  city: string
  weather: WeatherData | null
  loading?: boolean
}

const WEATHER_ICONS: Record<string, string> = {
  '晴': '☀️',
  '多云': '⛅',
  '阴': '☁️',
  '小雨': '🌦',
  '中雨': '🌧',
  '大雨': '🌧',
  '雷阵雨': '⛈',
  '雪': '❄️',
  '雾': '🌫',
}

function getIcon(weather: string): string {
  for (const [key, icon] of Object.entries(WEATHER_ICONS)) {
    if (weather.includes(key)) return icon
  }
  return '🌤'
}

function WeatherCard(props: Props) {
  const { city, weather, loading } = props

  return (
    <View className='weather-card'>
      <Text className='weather-icon'>
        {weather ? getIcon(weather.weather) : '🌤'}
      </Text>
      <View className='weather-info'>
        <Text className='weather-city'>{city}</Text>
        {weather ? (
          <View style='display:flex;align-items:baseline;'>
            <Text className='weather-temp'>{weather.temp}°</Text>
            <Text className='weather-text'>{weather.weather}</Text>
          </View>
        ) : (
          <Text className='weather-fallback'>
            {loading ? '获取中...' : '--'}
          </Text>
        )}
      </View>
    </View>
  )
}

export default memo(WeatherCard)
