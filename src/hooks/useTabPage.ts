import { useDidShow } from '@tarojs/taro'
import { useTabStore } from '../stores/useTabStore'

/** Tab 页通用行为：每次显示时同步自定义 TabBar 高亮 */
export function useTabPage(index: number): void {
  useDidShow(() => {
    useTabStore.getState().setTab(index)
  })
}
