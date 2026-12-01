import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { BudgetItem, BudgetMonth, Category, CustomTheme, Profile, Projection, Subscription, ThemeName, Transaction } from '../lib/types'
import { applyTheme, resolveTheme } from '../lib/themes'
import { currentPeriod, yearOf } from '../lib/format'

interface Data {
  profile: Profile | null
  categories: Category[]
  items: BudgetItem[]
  months: BudgetMonth[]
  projections: Projection[]
  transactions: Transaction[]
  /** Movimientos de años anteriores: solo se usan para calcular el sobrante que pasa de mes a mes */
  pastTransactions: Transaction[]
  subscriptions: Subscription[]
  /** false si todavía no se creó la tabla de suscripciones en Supabase (0004_subscriptions.sql) */
  subscriptionsReady: boolean
}

interface AppState extends Data {
  session: Session | null
  authReady: boolean
  loading: boolean
  error: string | null
  period: string
  setPeriod: (p: string) => void
  reload: () => Promise<void>
  theme: ThemeName
  customTheme: CustomTheme | null
  setTheme: (t: ThemeName, custom?: CustomTheme | null) => void
}

const EMPTY: Data = { profile: null, categories: [], items: [], months: [], projections: [], transactions: [], pastTransactions: [], subscriptions: [], subscriptionsReady: true }
const Ctx = createContext<AppState | null>(null)
const THEME_KEY = 'mp.theme'

function readStoredTheme(): { theme: ThemeName; custom: CustomTheme | null } {
  try {
    const raw = localStorage.getItem(THEME_KEY)
    if (raw) return JSON.parse(raw)
  } catch { /* sin almacenamiento disponible */ }
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches
  return { theme: prefersDark ? 'dark' : 'light', custom: null }
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [data, setData] = useState<Data>(EMPTY)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [period, setPeriod] = useState(currentPeriod())
  const stored = useMemo(readStoredTheme, [])
  const [theme, setThemeName] = useState<ThemeName>(stored.theme)
  const [customTheme, setCustomTheme] = useState<CustomTheme | null>(stored.custom)

  const year = yearOf(period)

  useEffect(() => {
    applyTheme(resolveTheme(theme, customTheme))
  }, [theme, customTheme])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setAuthReady(true)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  const reload = useCallback(async () => {
    if (!session) { setData(EMPTY); return }
    setLoading(true)
    setError(null)
    const from = `${year}-01-01`
    const to = `${year}-12-31`
    const [p, c, i, m, pr, t, past, subs] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', session.user.id).maybeSingle(),
      supabase.from('categories').select('*').order('sort_order'),
      supabase.from('budget_items').select('*').order('sort_order'),
      // Todos los meses: el tipo de cambio e impuesto de meses pasados se necesitan para el sobrante
      supabase.from('budget_months').select('*'),
      supabase.from('projections').select('*').gte('period', from).lte('period', to),
      supabase.from('transactions').select('*').gte('occurred_on', from).lte('occurred_on', to).order('occurred_on', { ascending: false }),
      supabase.from('transactions').select('*').lt('occurred_on', from),
      supabase.from('subscriptions').select('*').order('start_date'),
    ])
    const firstError = [p, c, i, m, pr, t, past].find((r) => r.error)?.error
    if (firstError) setError(firstError.message)
    setData({
      profile: (p.data as Profile) ?? null,
      categories: (c.data as Category[]) ?? [],
      items: (i.data as BudgetItem[]) ?? [],
      months: (m.data as BudgetMonth[]) ?? [],
      projections: (pr.data as Projection[]) ?? [],
      transactions: (t.data as Transaction[]) ?? [],
      pastTransactions: (past.data as Transaction[]) ?? [],
      subscriptions: (subs.data as Subscription[]) ?? [],
      subscriptionsReady: !subs.error,
    })
    setLoading(false)
  }, [session, year])

  useEffect(() => { reload() }, [reload])

  // Cuando llega el perfil, se usa el tema guardado en la nube
  useEffect(() => {
    if (data.profile?.theme) {
      setThemeName(data.profile.theme)
      setCustomTheme(data.profile.custom_theme)
    }
  }, [data.profile?.theme, data.profile?.custom_theme])

  const setTheme = useCallback((t: ThemeName, custom?: CustomTheme | null) => {
    const nextCustom = custom === undefined ? customTheme : custom
    setThemeName(t)
    setCustomTheme(nextCustom)
    try { localStorage.setItem(THEME_KEY, JSON.stringify({ theme: t, custom: nextCustom })) } catch { /* ignore */ }
    if (session) {
      supabase.from('profiles').update({ theme: t, custom_theme: nextCustom }).eq('id', session.user.id).then()
    }
  }, [customTheme, session])

  const value: AppState = {
    ...data, session, authReady, loading, error, period, setPeriod, reload,
    theme, customTheme, setTheme,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useApp() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useApp fuera de AppStateProvider')
  return v
}
