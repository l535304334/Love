import { useCallback, useState } from 'react'

/** 下拉刷新样板：refreshing 状态 + onRefresh 回调 */
export function usePullRefresh(reload: () => Promise<unknown>) {
  const [refreshing, setRefreshing] = useState(false)
  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    try {
      await reload()
    } finally {
      setRefreshing(false)
    }
  }, [reload])
  return { refreshing, onRefresh }
}
