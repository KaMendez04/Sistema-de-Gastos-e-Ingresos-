import { useMemo } from 'react'
import { useApp } from './AppState'
import { summarizeMonth } from '../lib/budget'

export function useSummary(period?: string) {
  const app = useApp()
  const p = period ?? app.period
  return useMemo(() => {
    if (!app.profile) return null
    return summarizeMonth({
      period: p,
      profile: app.profile,
      categories: app.categories,
      items: app.items,
      months: app.months,
      projections: app.projections,
      transactions: app.transactions,
    })
  }, [p, app.profile, app.categories, app.items, app.months, app.projections, app.transactions])
}
