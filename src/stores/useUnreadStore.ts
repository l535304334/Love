import { create } from 'zustand'

interface UnreadState {
  notes: number
  letters: number
  pickups: number
  memos: number
  total: number

  // Actions
  setUnread: (unread: Partial<Omit<UnreadState, 'total'>>) => void
  clearNotes: () => void
  clearLetters: () => void
  clearPickups: () => void
  clearMemos: () => void
  clearAll: () => void
}

function calcTotal(state: Pick<UnreadState, 'notes' | 'letters' | 'pickups' | 'memos'>): number {
  return state.notes + state.letters + state.pickups + state.memos
}

export const useUnreadStore = create<UnreadState>((set) => ({
  notes: 0,
  letters: 0,
  pickups: 0,
  memos: 0,
  total: 0,

  setUnread: (unread) =>
    set((state) => {
      const next = { ...state, ...unread }
      next.total = calcTotal(next)
      return next
    }),

  clearNotes: () => set((state) => ({ ...state, notes: 0, total: calcTotal({ ...state, notes: 0 }) })),
  clearLetters: () => set((state) => ({ ...state, letters: 0, total: calcTotal({ ...state, letters: 0 }) })),
  clearPickups: () => set((state) => ({ ...state, pickups: 0, total: calcTotal({ ...state, pickups: 0 }) })),
  clearMemos: () => set((state) => ({ ...state, memos: 0, total: calcTotal({ ...state, memos: 0 }) })),

  clearAll: () => set({ notes: 0, letters: 0, pickups: 0, memos: 0, total: 0 }),
}))
