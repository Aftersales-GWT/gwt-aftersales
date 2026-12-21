import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

export type SortState = { key: string; dir: 'asc' | 'desc' } | null

/** Column sorts by table id: kept for the session, and read by the PPT export. */
export const useSortStore = create<{ sorts: Record<string, SortState>; put: (id: string, s: SortState) => void }>()(
  persist(
    (set) => ({ sorts: {}, put: (id, s) => set((st) => ({ sorts: { ...st.sorts, [id]: s } })) }),
    { name: 'gwt-sorts-v1', storage: createJSONStorage(() => sessionStorage) },
  ),
)
