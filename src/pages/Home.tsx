import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Settings, Undo2 } from 'lucide-react'
import { useApp } from '../state/AppState'
import { useSummary } from '../state/useSummary'
import { addMonths, money, periodLabel } from '../lib/format'
import { Card, CatIcon, Empty, HelpButton, MonthSwitcher, Progress, Variance } from '../components/ui'
import { maybeFirstTour } from '../lib/tour'
import { UpcomingCharges } from '../components/UpcomingCharges'
import { TransactionForm } from '../components/TransactionForm'

export default function Home() {
  const { profile, loading } = useApp()
  const s = useSummary()
  const nav = useNavigate()
  const [adding, setAdding] = useState(false)
  const ready = !!s && !!profile
  useEffect(() => { if (ready) maybeFirstTour() }, [ready])
  if (!s || !profile) return <div className="page"><p className="muted">{loading ? 'Cargando…' : ''}</p></div>
  const cur = profile.base_currency

  const hasPlan = s.categories.some((c) => c.projected > 0)

  return (
    <div className="page">
      <header className="home-head">
        <div className="row-between">
          <p className="greeting">Hola{profile.display_name ? `, ${profile.display_name}` : ''}</p>
          <div className="header-actions">
            <HelpButton />
            <button className="icon-btn" data-tour="settings" aria-label="Ajustes" onClick={() => nav('/ajustes')}><Settings size={20} strokeWidth={1.7} /></button>
          </div>
        </div>
        <MonthSwitcher />
      </header>

      <Card className="hero">
        <p className="eyebrow">Colchón libre</p>
        <p className="big-number">{money(s.buffer.projected, cur)}</p>
        <p className="muted small">
          Real: <strong className={s.buffer.actual >= 0 ? 'pos-text' : 'neg-text'}>{money(s.buffer.actual, cur)}</strong>
        </p>
        {s.carryIn > 0 && (
          <p className="carry-chip" data-tour="carry">
            <Undo2 size={14} /> Incluye {money(s.carryIn, cur)} que te sobró en {periodLabel(addMonths(s.period, -1)).split(' ')[0].toLowerCase()}
          </p>
        )}
      </Card>

      <div className="stats">
        <Card className="stat">
          <p className="eyebrow">Ingresos</p>
          <p className="stat-number">{money(s.income.projected, cur, { compact: true })}</p>
        </Card>
        <Card className="stat">
          <p className="eyebrow">Gastos</p>
          <p className="stat-number">{money(s.expenses.projected, cur, { compact: true })}</p>
        </Card>
      </div>

      <UpcomingCharges />

      {!hasPlan && (
        <Empty
          title="Aún no hay plan para este mes"
          text="Proyecta tus ingresos y gastos para empezar."
          action={<button className="btn primary" onClick={() => nav('/plan')}>Armar el plan</button>}
        />
      )}

      {hasPlan && (
        <section>
          <h2 className="section-title">Categorías</h2>
          <div className="list">
            {s.categories.filter((c) => c.projected > 0 || c.actual > 0).map((c) => (
              <Card key={c.category.id} className="cat-row" onClick={() => nav(`/movimientos?cat=${c.category.id}`)}>
                <CatIcon icon={c.category.icon} color={c.category.color} />
                <div className="grow">
                  <div className="row-between">
                    <span className="cat-name">{c.category.name}</span>
                    <Variance value={c.variance} currency={cur} />
                  </div>
                  <Progress value={c.actual} max={c.projected} color={c.category.color} />
                  <p className="muted tiny">
                    {money(c.actual, cur)} de {money(c.projected, cur)}
                  </p>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      <button className="fab" aria-label="Agregar movimiento" onClick={() => setAdding(true)}>
        <Plus size={26} />
      </button>
      <TransactionForm open={adding} onClose={() => setAdding(false)} />
    </div>
  )
}
