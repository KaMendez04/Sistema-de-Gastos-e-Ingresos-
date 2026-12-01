import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight, Repeat } from 'lucide-react'
import { useApp } from '../state/AppState'
import { money, todayISO } from '../lib/format'
import { nextCharge } from '../lib/subscriptions'
import { chargeText } from './Subscriptions'
import { Card } from './ui'

/** Tarjeta de Inicio con los cobros de suscripciones de los próximos 7 días (o sin registrar). */
export function UpcomingCharges() {
  const { subscriptions, transactions, pastTransactions } = useApp()
  const nav = useNavigate()
  const upcoming = useMemo(() => {
    const txs = [...pastTransactions, ...transactions]
    const today = todayISO()
    return subscriptions
      .filter((s) => s.active)
      .map((s) => ({ s, next: nextCharge(s, txs, today) }))
      .filter((x): x is { s: typeof x.s; next: NonNullable<typeof x.next> } => !!x.next && (x.next.overdue || x.next.days <= 7))
      .sort((a, b) => a.next.date.localeCompare(b.next.date))
      .slice(0, 3)
  }, [subscriptions, transactions, pastTransactions])

  if (!upcoming.length) return null
  return (
    <section data-tour="upcoming">
      <h2 className="section-title">Próximos cobros</h2>
      <Card className="plan-list" onClick={() => nav('/compras?tab=subs')}>
        {upcoming.map(({ s, next }) => {
          const st = chargeText(s, next)
          return (
            <div key={s.id} className="plan-row">
              <span className="soft-icon"><Repeat size={16} /></span>
              <div className="grow">
                <p>{s.name}</p>
                <p className={`tiny ${st.tone === 'neg' ? 'neg-text' : st.tone === 'soon' ? 'accent-text' : 'muted'}`}>{st.text}</p>
              </div>
              <span className="small strong">{money(Number(s.amount), s.currency)}</span>
              <ChevronRight size={16} className="muted" />
            </div>
          )
        })}
      </Card>
    </section>
  )
}
