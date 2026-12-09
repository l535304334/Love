import { create } from 'zustand'

type CareView = 'alerts' | 'period' | 'articles'

interface TabState {
  current: number
  setTab: (index: number) => void
  pendingCareView: CareView | null
  setPendingCareView: (view: CareView | null) => void
}

export const useTabStore = create<TabState>((set) => ({
  current: 0,
  setTab: (index: number) => set({ current: index }),
  pendingCareView: null,
  setPendingCareView: (view: CareView | null) => set({ pendingCareView: view }),
}))
