import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

/**
 * Which charts are hidden. `all` is the top-bar switch; `own` holds the per-chart choices made with each
 * chart's own button, which win over the switch until the switch is used again. Kept between visits.
 */
export const useChartStore = create<{
  all: boolean
  own: Record<string, boolean>
  setAll: (hidden: boolean) => void
  toggle: (id: string) => void
}>()(
  persist(
    (set) => ({
      all: false,
      own: {},
      setAll: (hidden) => set({ all: hidden, own: {} }),
      toggle: (id) => set((st) => ({ own: { ...st.own, [id]: !(st.own[id] ?? st.all) } })),
    }),
    { name: 'gwt-charts-v1', storage: createJSONStorage(() => localStorage) },
  ),
)

/** Dashboard sections opened to show their charts and details (folded = summary cards only). Kept between visits. */
export const useSectionStore = create<{ open: Record<string, boolean>; set: (ids: string[], open: boolean) => void }>()(
  persist(
    (set) => ({ open: {}, set: (ids, o) => set((st) => ({ open: { ...st.open, ...Object.fromEntries(ids.map((i) => [i, o])) } })) }),
    { name: 'gwt-sections-v1', storage: createJSONStorage(() => localStorage) },
  ),
)
