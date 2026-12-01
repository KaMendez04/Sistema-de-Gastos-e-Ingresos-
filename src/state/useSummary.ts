import { useMemo } from 'react'
import { useApp } from './AppState'
import { carryOvers, summarizeMonth } from '../lib/budget'
import { yearOf } from '../lib/format'

/** Sobrante que le llega a cada mes del año cargado (y a los anteriores). */
export function useCarryOvers() {
  const app = useApp()
  const until = `${yearOf(app.period)}-12-01`
  return useMemo(() => {
    if (!app.profile) return new Map<string, number>()
    return carryOvers({
      until, profile: app.profile, categories: app.categories, items: app.items, months: app.months,
      transactions: [...app.pastTransactions, ...app.transactions],
    })
  }, [until, app.profile, app.categories, app.items, app.months, app.pastTransactions, app.transactions])
}

export function useSummary(period?: string) {
  const app = useApp()
  const carry = useCarryOvers()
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
      carryIn: carry.get(p) ?? 0,
    })
  }, [p, carry, app.profile, app.categories, app.items, app.months, app.projections, app.transactions])
}
