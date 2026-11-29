import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useApp } from '../state/AppState'
import { dateLabel, money, periodOf } from '../lib/format'
import { toBase, monthSettings } from '../lib/budget'
import type { Transaction } from '../lib/types'
import { Card, CatIcon, Empty, MonthSwitcher, PageHeader } from '../components/ui'
import { TransactionForm } from '../components/TransactionForm'

export default function Movements() {
  const { transactions, categories, items, period, profile, months } = useApp()
  const [params, setParams] = useSearchParams()
  const catFilter = params.get('cat') ?? ''
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [adding, setAdding] = useState(false)

  const list = useMemo(
    () => transactions.filter((t) => periodOf(t.occurred_on) === period && (!catFilter || t.category_id === catFilter)),
    [transactions, period, catFilter],
  )

  const groups = useMemo(() => {
    const g = new Map<string, Transaction[]>()
    for (const t of list) g.set(t.occurred_on, [...(g.get(t.occurred_on) ?? []), t])
    return [...g.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  }, [list])

  if (!profile) return null
  const rate = monthSettings(period, months, profile).exchangeRate
  const catById = new Map(categories.map((c) => [c.id, c]))
  const itemById = new Map(items.map((i) => [i.id, i]))

  return (
    <div className="page">
      <PageHeader title="Movimientos" subtitle="Lo real" />
      <MonthSwitcher />

      <div className="chips">
        <button className={`chip ${!catFilter ? 'active' : ''}`} onClick={() => setParams({})}>Todos</button>
        {categories.filter((c) => !c.archived).map((c) => (
          <button key={c.id} className={`chip ${catFilter === c.id ? 'active' : ''}`} onClick={() => setParams({ cat: c.id })}>
            <span className="dot" style={{ background: c.color }} />{c.name}
          </button>
        ))}
      </div>

      {groups.length === 0 && (
        <Empty title="Sin movimientos" text="Registra lo que entra y sale para comparar contra tu plan." />
      )}

      {groups.map(([date, txs]) => (
        <section key={date}>
          <h2 className="section-title small-title">{dateLabel(date)}</h2>
          <Card className="tx-list">
            {txs.map((t) => {
              const c = catById.get(t.category_id)
              const it = t.item_id ? itemById.get(t.item_id) : undefined
              const isIncome = c?.kind === 'income'
              return (
                <button key={t.id} className="tx" onClick={() => setEditing(t)}>
                  {c && <CatIcon icon={c.icon} color={c.color} size={32} />}
                  <div className="grow left">
                    <p>{it?.name ?? t.description ?? c?.name}</p>
                    <p className="muted tiny">{it ? t.description ?? c?.name : c?.name}{t.hours ? ` · ${t.hours} h` : ''}</p>
                  </div>
                  <div className="right">
                    <p className={isIncome ? 'pos-text' : ''}>{isIncome ? '+' : ''}{money(Number(t.amount), t.currency)}</p>
                    {t.currency !== profile.base_currency && (
                      <p className="muted tiny">{money(toBase(Number(t.amount), t.currency, profile, rate), profile.base_currency)}</p>
                    )}
                  </div>
                </button>
              )
            })}
          </Card>
        </section>
      ))}

      <button className="fab" aria-label="Agregar movimiento" onClick={() => setAdding(true)}><Plus size={26} /></button>
      <TransactionForm open={adding} onClose={() => setAdding(false)} preset={catFilter ? { category_id: catFilter } : undefined} />
      <TransactionForm open={!!editing} onClose={() => setEditing(null)} editing={editing} />
    </div>
  )
}
