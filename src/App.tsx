import { lazy, Suspense } from 'react'
import { HashRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { BarChart3, Home as HomeIcon, ListChecks, ShoppingBag, Wallet } from 'lucide-react'
import { AppStateProvider, useApp } from './state/AppState'
import Login from './pages/Login'
import Home from './pages/Home'
import Movements from './pages/Movements'
import Plan from './pages/Plan'
import Purchases from './pages/Purchases'
import Settings from './pages/Settings'

// Reportes carga los gráficos solo cuando se abre
const Reports = lazy(() => import('./pages/Reports'))

const TABS = [
  { to: '/', label: 'Inicio', icon: HomeIcon },
  { to: '/plan', label: 'Plan', icon: ListChecks },
  { to: '/movimientos', label: 'Real', icon: Wallet },
  { to: '/compras', label: 'Compras', icon: ShoppingBag },
  { to: '/reportes', label: 'Reportes', icon: BarChart3 },
]

function Shell() {
  const { session, authReady, error } = useApp()
  if (!authReady) return <div className="splash"><img src="/logo.png" alt="Mi Presupuesto" className="brand-logo splash-logo" /></div>
  if (!session) return <Login />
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
