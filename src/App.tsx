import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { App as CapApp } from '@capacitor/app'
import { HashRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { BarChart3, Home as HomeIcon, ListChecks, ShoppingBag, Wallet } from 'lucide-react'
import { AppStateProvider, useApp } from './state/AppState'
import Login from './pages/Login'
import Home from './pages/Home'
import Movements from './pages/Movements'
import Plan from './pages/Plan'
import Purchases from './pages/Purchases'
import Settings from './pages/Settings'
import ResetPassword, { isRecoveryUrl } from './pages/ResetPassword'
import { LockScreen } from './components/LockScreen'
import { CoinLogo } from './components/CoinLogo'
import Setup, { setupDone } from './pages/Setup'
import { getLockMode, RELOCK_AFTER_MS } from './lib/lock'
import { syncPurchaseReminders, syncSubscriptionReminders } from './lib/notify'
import { extendHorizonDaily } from './lib/subscriptions'
import { money, yearOf } from './lib/format'

// Reportes carga los gráficos solo cuando se abre
const Reports = lazy(() => import('./pages/Reports'))

const TABS = [
  { to: '/', label: 'Inicio', icon: HomeIcon },
  { to: '/plan', label: 'Plan', icon: ListChecks },
  { to: '/movimientos', label: 'Real', icon: Wallet },
  { to: '/compras', label: 'Compras', icon: ShoppingBag },
  { to: '/reportes', label: 'Reportes', icon: BarChart3 },
]

/** Bloquea la app al abrirla y al volver después de un rato fuera. */
function useAppLock(active: boolean) {
  const [locked, setLocked] = useState(() => getLockMode() !== 'off')
  const leftAt = useRef<number | null>(null)
  useEffect(() => {
    if (!active) return
    const onChange = (isActive: boolean) => {
      if (!isActive) { leftAt.current = Date.now(); return }
      if (leftAt.current && Date.now() - leftAt.current > RELOCK_AFTER_MS && getLockMode() !== 'off') setLocked(true)
      leftAt.current = null
    }
    if (Capacitor.isNativePlatform()) {
      const h = CapApp.addListener('appStateChange', (s) => onChange(s.isActive))
      return () => { h.then((x) => x.remove()) }
    }
    const onVis = () => onChange(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [active])
  const unlock = useCallback(() => setLocked(false), [])
  return { locked, unlock }
}

/** Mantiene al día los avisos de compras planeadas cuando cambia el plan del año actual. */
function usePurchaseReminders() {
  const { categories, items, projections, profile, period } = useApp()
  useEffect(() => {
    if (!profile || yearOf(period) !== new Date().getFullYear()) return
    const cur = profile.base_currency
    syncPurchaseReminders({ categories, items, projections, formatMoney: (n) => money(n, cur) }).catch(() => {})
  }, [categories, items, projections, profile, period])
}

/** Suscripciones: alarga el plan una vez al día y reprograma los avisos de cobro. */
function useSubscriptionSync() {
  const { subscriptions, transactions, pastTransactions, profile, reload } = useApp()
  const extended = useRef(false)
  useEffect(() => {
    if (!profile || !subscriptions.length) return
    if (!extended.current) {
      extended.current = true
      extendHorizonDaily(subscriptions).then((changed) => { if (changed) reload() }).catch(() => {})
    }
    syncSubscriptionReminders(subscriptions, [...pastTransactions, ...transactions], (n, c) => money(n, c)).catch(() => {})
  }, [subscriptions, transactions, pastTransactions, profile, reload])
}

function Shell() {
  const { session, authReady, error } = useApp()
  usePurchaseReminders()
  useSubscriptionSync()
  // Si se abrió desde el enlace de "Olvidé mi contraseña", primero va la pantalla de contraseña nueva
  const [recovering, setRecovering] = useState(isRecoveryUrl)
  useEffect(() => {
    const onHash = () => { if (isRecoveryUrl()) setRecovering(true) }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const { locked, unlock } = useAppLock(!!session)
  const mode = getLockMode()

  // Si la persona acaba de iniciar sesión con su correo, no se le pide además el bloqueo
  const hadSession = useRef<boolean | null>(null)
  useEffect(() => {
    if (!authReady) return
    if (hadSession.current === false && session) unlock()
    hadSession.current = !!session
  }, [authReady, session, unlock])

  // Configuración inicial (estilo y bloqueo): lo primero después de iniciar sesión
  const [setupOk, setSetupOk] = useState(false)

  if (!authReady) return <div className="splash"><CoinLogo size={110} className="splash-logo" /></div>
  if (recovering) return <ResetPassword onFinish={() => setRecovering(false)} />
  if (!session) return <Login />
  if (!setupOk && !setupDone(session.user.id)) return <Setup onDone={() => { setSetupOk(true); unlock() }} />
  if (locked && mode !== 'off') return <LockScreen mode={mode} onUnlock={unlock} />
  return (
    <div className="app">
      {error && <p className="error banner">{error}</p>}
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/plan" element={<Plan />} />
          <Route path="/movimientos" element={<Movements />} />
          <Route path="/compras" element={<Purchases />} />
          <Route path="/reportes" element={<Suspense fallback={<div className="page" />}><Reports /></Suspense>} />
          <Route path="/ajustes" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
      <nav className="tabbar">
        {TABS.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `tab ${isActive ? 'active' : ''}`}>
            <Icon size={21} strokeWidth={1.7} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}

export default function App() {
  return (
    <AppStateProvider>
      {/* HashRouter funciona bien dentro de Capacitor (archivos locales) */}
      <HashRouter>
        <Shell />
      </HashRouter>
    </AppStateProvider>
  )
}
