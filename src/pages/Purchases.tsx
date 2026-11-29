import { useMemo, useState } from 'react'
import { Check, Plus } from 'lucide-react'
import { useApp } from '../state/AppState'
import { dateLabel, money, periodLabel, periodOf, yearOf, yearPeriods } from '../lib/format'
import { itemProjectedRaw, monthSettings, toBase } from '../lib/budget'
import { saveItem, setProjection } from '../lib/api'
import type { BudgetItem, Transaction } from '../lib/types'
import { Card, Empty, Field, PageHeader, Segmented, Sheet } from '../components/ui'
import { TransactionForm, type TxPreset } from '../components/TransactionForm'

interface Row {
  item: BudgetItem
  period: string
  projected: number // base
  rawProjected: number
  actual: number // base
  txs: Transaction[]
}

type Filter = 'pending' | 'done' | 'all'

export default function Purchases() {
  const { profile, categories, items, projections, transactions, months, period } = useApp()
  const [filter, setFilter] = useState<Filter>('pending')
  const [buy, setBuy] = useState<TxPreset | null>(null)
  const [adding, setAdding] = useState(false)
  const year = yearOf(period)

  const purchaseCats = categories.filter((c) => c.is_planned_purchases && !c.archived)
  const rows = useMemo<Row[]>(() => {
    if (!profile) return []
    const catIds = new Set(purchaseCats.map((c) => c.id))
    const out: Row[] = []
    const periods = yearPeriods(year)
    const rateOf = (p: string) => monthSettings(p, months, profile).exchangeRate
    for (const item of items.filter((i) => catIds.has(i.category_id) && !i.archived)) {
      const itemRows: Row[] = []
      for (const p of periods) {
        const proj = projections.find((x) => x.item_id === item.id && x.period === p)
        const rawProjected = itemProjectedRaw(item, proj)
        if (rawProjected > 0) {
          itemRows.push({ item, period: p, rawProjected, projected: toBase(rawProjected, item.currency, profile, rateOf(p)), actual: 0, txs: [] })
        }
      }
      // Cada compra se empareja con su mes planeado; si se compró en otro mes,
      // se asigna a la primera proyección pendiente (o queda como compra no planeada).
      const itemTxs = transactions.filter((t) => t.item_id === item.id).sort((a, b) => a.occurred_on.localeCompare(b.occurred_on))
      const orphans: Transaction[] = []
      for (const t of itemTxs) {
        const row = itemRows.find((r) => r.period === periodOf(t.occurred_on))
        if (row) row.txs.push(t)
        else orphans.push(t)
      }
      for (const t of orphans) {
        const row = itemRows.find((r) => r.txs.length === 0)
        if (row) row.txs.push(t)
        else itemRows.push({ item, period: periodOf(t.occurred_on), rawProjected: 0, projected: 0, actual: 0, txs: [t] })
      }
      for (const r of itemRows) {
        r.actual = r.txs.reduce((s, t) => s + toBase(Number(t.amount), t.currency, profile, rateOf(periodOf(t.occurred_on))), 0)
      }
      out.push(...itemRows)
    }
    out.sort((a, b) => a.period.localeCompare(b.period))
    return out
  }, [profile, purchaseCats, items, projections, transactions, months, year])

  if (!profile) return null
  const cur = profile.base_currency
  const done = rows.filter((r) => r.txs.length > 0)
  const shown = rows.filter((r) => (filter === 'all' ? true : filter === 'done' ? r.txs.length > 0 : r.txs.length === 0))
  const netDiff = done.reduce((s, r) => s + (r.projected - r.actual), 0)

  return (
    <div className="page">
      <PageHeader title="Compras" subtitle={`Planeadas · ${year}`}
        right={<button className="icon-btn accent" aria-label="Nueva compra planeada" onClick={() => setAdding(true)}><Plus size={20} /></button>} />

      {done.length > 0 && (
        <Card className="hero small-hero">
          <p className="eyebrow">Frente a lo proyectado</p>
          <p className={`big-number ${netDiff >= 0 ? 'pos-text' : 'neg-text'}`}>{money(netDiff, cur, { sign: true })}</p>
          <p className="muted small">
            {netDiff >= 0 ? 'Has gastado menos de lo planeado en tus compras.' : 'Tus compras han costado más de lo planeado.'}
          </p>
        </Card>
      )}

      <Segmented<Filter> value={filter} onChange={setFilter}
        options={[{ value: 'pending', label: 'Pendientes' }, { value: 'done', label: 'Compradas' }, { value: 'all', label: 'Todas' }]} />

      {shown.length === 0 && (
        <Empty
          title={filter === 'done' ? 'Todavía no has marcado compras' : 'No hay compras pendientes'}
          text="Agrega lo que planeas comprar con su monto estimado y el mes."
        />
      )}

      <div className="list">
        {shown.map((r) => {
          const bought = r.txs.length > 0
          const diff = r.projected - r.actual
          return (
            <Card key={r.item.id + r.period} className="purchase">
              <div className="row-between">
                <div>
                  <p className="cat-name">{r.item.name}</p>
                  <p className="muted tiny">{periodLabel(r.period)}{bought ? ` · comprado el ${dateLabel(r.txs[0].occurred_on)}` : ''}</p>
                </div>
                {bought ? (
                  <span className={`badge ${diff >= 0 ? 'pos' : 'neg'}`}>
                    {diff >= 0 ? `Ahorraste ${money(diff, cur)}` : `Te pasaste ${money(-diff, cur)}`}
                  </span>
                ) : (
                  <button className="btn soft small" onClick={() => setBuy({
                    category_id: r.item.category_id, item_id: r.item.id,
                    projectedHint: { amount: r.rawProjected, currency: r.item.currency },
                  })}>
                    <Check size={14} /> Lo compré
                  </button>
                )}
              </div>
              <div className="compare">
                <div><p className="muted tiny">Proyectado</p><p>{money(r.projected, cur)}</p></div>
                <div><p className="muted tiny">Real</p><p>{bought ? money(r.actual, cur) : '—'}</p></div>
              </div>
            </Card>
          )
        })}
      </div>

      <TransactionForm open={!!buy} onClose={() => setBuy(null)} preset={buy ?? undefined} />
      <NewPurchase open={adding} onClose={() => setAdding(false)} />
    </div>
  )
}

function NewPurchase({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { categories, profile, period, reload } = useApp()
  const cats = categories.filter((c) => c.is_planned_purchases && !c.archived)
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [month, setMonth] = useState(period.slice(0, 7))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!cats[0]) return setErr('Marca alguna categoría como "Compras planeadas" en Ajustes.')
    if (!name.trim() || !(Number(amount) > 0)) return setErr('Completa el nombre y el monto')
    setBusy(true)
    try {
      const created = await saveItem({ name: name.trim(), category_id: cats[0].id, currency: profile?.base_currency ?? 'CRC', calc_type: 'fixed' })
      if (created) await setProjection(created.id, `${month}-01`, Number(amount))
      await reload()
      setName(''); setAmount('')
      onClose()
    } catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Nueva compra planeada">
      <form className="form" onSubmit={submit}>
        <Field label="¿Qué quieres comprar?"><input value={name} onChange={(e) => setName(e.target.value)} autoFocus /></Field>
        <Field label={`Monto estimado (${profile?.base_currency})`}>
          <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
        </Field>
        <Field label="¿Para qué mes?"><input type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></Field>
        {err && <p className="error">{err}</p>}
        <button className="btn primary" disabled={busy}>{busy ? 'Guardando…' : 'Agregar'}</button>
      </form>
    </Sheet>
  )
}
