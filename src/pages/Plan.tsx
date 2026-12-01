import { useEffect, useState } from 'react'
import { ChevronDown, CopyPlus, Pencil, Plus, Repeat, Settings2, Undo2 } from 'lucide-react'
import { useApp } from '../state/AppState'
import { useSummary } from '../state/useSummary'
import { addMonths, currencySymbol, money, periodLabel, yearPeriods, yearOf } from '../lib/format'
import { copyMonth, setMonthSettings, setProjection, setProjectionMany } from '../lib/api'
import type { BudgetItem } from '../lib/types'
import type { ItemLine } from '../lib/budget'
import { Card, CatIcon, Field, MonthSwitcher, PageHeader } from '../components/ui'
import { ItemForm } from '../components/ItemForm'

export default function Plan() {
  const { profile, period, projections, reload } = useApp()
  const s = useSummary()
  const [itemForm, setItemForm] = useState<{ open: boolean; editing?: BudgetItem | null; categoryId?: string }>({ open: false })
  const [busy, setBusy] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  if (!s || !profile) return null
  const cur = profile.base_currency
  const restOfYear = yearPeriods(yearOf(period)).filter((p) => p > period)

  async function repeat(target: 'next' | 'year') {
    const targets = target === 'next' ? [addMonths(period, 1)] : restOfYear
    if (!targets.length) return
    const msg = target === 'next'
      ? `¿Copiar todo lo proyectado de ${periodLabel(period)} a ${periodLabel(targets[0])}?`
      : `¿Copiar lo proyectado a los ${targets.length} meses restantes del año?`
    if (!confirm(msg)) return
    setBusy(true)
    await copyMonth(projections.filter((p) => p.period === period).map((p) => ({ item_id: p.item_id, amount: Number(p.amount) })), targets)
    await reload()
    setBusy(false)
  }

  return (
    <div className="page">
      <PageHeader title="Plan" subtitle="Lo proyectado" />
      <MonthSwitcher />

      {/* Botón para mostrar/ocultar config del mes */}
      <button className="btn ghost small" onClick={() => setShowSettings(!showSettings)} type="button" style={{ alignSelf: 'flex-start' }}>
        <Settings2 size={14} /> Config del mes <ChevronDown size={14} style={{ transform: showSettings ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
      </button>
      {showSettings && <MonthSettingsCard key={period} />}

      {s.carryIn > 0 && (
        <Card className="carry-card">
          <span className="soft-icon"><Undo2 size={18} /></span>
          <div className="grow">
            <p>Sobrante de {periodLabel(addMonths(period, -1)).split(' ')[0].toLowerCase()}</p>
            <p className="muted tiny">Lo que no gastaste ni ahorraste el mes pasado. Se suma a tu dinero de este mes.</p>
          </div>
          <strong className="pos-text">+{money(s.carryIn, cur)}</strong>
        </Card>
      )}

      {s.categories.map((c) => (
        <section key={c.category.id}>
          <div className="section-head">
            <CatIcon icon={c.category.icon} color={c.category.color} size={30} />
            <h2 className="section-title grow">{c.category.name}</h2>
            <span className="muted small">{money(c.projected, cur)}</span>
          </div>
          <Card className="plan-list">
            {c.items.map((l) => (
              <PlanRow key={l.item.id + period} line={l} period={period} restOfYear={restOfYear}
                onEdit={() => setItemForm({ open: true, editing: l.item })} />
            ))}
            {c.category.kind === 'income' && s.taxProjected > 0 && c.category.id === s.categories.find((x) => x.category.kind === 'income')?.category.id && (
              <div className="plan-row auto">
                <div className="grow"><p>Impuesto ({s.settings.taxRate} %)</p><p className="muted tiny">Automático</p></div>
                <span className="muted">{money(s.taxProjected, cur)}</span>
              </div>
            )}
            <button className="add-row" onClick={() => setItemForm({ open: true, categoryId: c.category.id })}>
              <Plus size={16} /> Agregar rubro
            </button>
          </Card>
        </section>
      ))}

      {/* Resumen simplificado */}
      <Card>
        <div className="row-between"><span>Ingresos</span><span>{money(s.income.projected, cur)}</span></div>
        {s.carryIn > 0 && <div className="row-between"><span>+ Sobrante del mes pasado</span><span>{money(s.carryIn, cur)}</span></div>}
        <div className="row-between"><span>− Gastos</span><span>{money(s.expenses.projected, cur)}</span></div>
        <div className="row-between"><span>− Sobres</span><span>{money(s.allocations.projected, cur)}</span></div>
        <div className="row-between strong" style={{ marginTop: 8, paddingTop: 8, borderTop: '1px dashed var(--border)' }}>
          <span>Colchón</span>
          <span className={s.buffer.projected >= 0 ? 'pos-text' : 'neg-text'}>{money(s.buffer.projected, cur)}</span>
        </div>
      </Card>

      <div className="stack">
        <button className="btn soft" disabled={busy} onClick={() => repeat('next')}><CopyPlus size={16} /> Copiar al siguiente mes</button>
        {restOfYear.length > 0 && (
          <button className="btn ghost" disabled={busy} onClick={() => repeat('year')}><Repeat size={16} /> Repetir en el año</button>
        )}
      </div>

      <ItemForm open={itemForm.open} editing={itemForm.editing} categoryId={itemForm.categoryId}
        onClose={() => setItemForm({ open: false })} />
    </div>
  )
}

function PlanRow({ line, period, restOfYear, onEdit }: {
  line: ItemLine
  period: string
  restOfYear: string[]
  onEdit: () => void
}) {
  const { projections, reload, subscriptions } = useApp()
  const { item } = line
  const isSub = subscriptions.some((s) => s.item_id === item.id)
  const stored = projections.find((p) => p.item_id === item.id && p.period === period)
  const initial = stored ? String(Number(stored.amount)) : ''
  const [value, setValue] = useState(initial)
  useEffect(() => setValue(initial), [initial])
  const hourly = item.calc_type === 'hourly'

  async function commit() {
    const n = Number(value.replace(',', '.')) || 0
    if (String(n) === (initial || '0')) return
    await setProjection(item.id, period, n)
    await reload()
  }

  async function fillRest() {
    const n = Number(value.replace(',', '.')) || 0
    if (!restOfYear.length || !confirm(`¿Usar ${hourly ? n + ' h' : money(n, item.currency)} en los meses restantes del año para "${item.name}"?`)) return
    await setProjectionMany(item.id, [period, ...restOfYear], n)
    await reload()
  }

  return (
    <div className="plan-row">
      <button className="grow left plain" onClick={onEdit}>
        <p>{item.name} <Pencil size={12} className="muted" /></p>
        <p className="muted tiny">{item.currency}{isSub && <span className="tag">Suscripción</span>}</p>
      </button>
      <div className="plan-input">
        <span>{hourly ? 'h' : currencySymbol(item.currency)}</span>
        <input inputMode="decimal" value={value} placeholder="0" aria-label={`Proyectado ${item.name}`}
          onChange={(e) => setValue(e.target.value.replace(/[^\d.,]/g, ''))}
          onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
      </div>
      {restOfYear.length > 0 && (
        <button className="icon-btn small" aria-label="Repetir en el resto del año" title="Repetir en el resto del año" onClick={fillRest}>
          <Repeat size={14} />
        </button>
      )}
    </div>
  )
}

function MonthSettingsCard() {
  const { profile, months, period, reload } = useApp()
  const m = months.find((x) => x.period === period)
  const [rate, setRate] = useState(String(m?.exchange_rate ?? profile?.default_exchange_rate ?? 1))
  const [tax, setTax] = useState(String(m?.tax_rate ?? profile?.default_tax_rate ?? 0))
  if (!profile) return null
  const showRate = profile.secondary_currency !== profile.base_currency

  async function save() {
    const r = Number(rate) || 1
    const t = Number(tax) || 0
    if (m && Number(m.exchange_rate) === r && Number(m.tax_rate) === t) return
    await setMonthSettings(period, r, t)
    await reload()
  }

  return (
    <Card className="month-settings">
      <div className="row-2">
        {showRate && (
          <Field label={`Tipo de cambio ${profile.secondary_currency}`} hint={`${currencySymbol(profile.base_currency).trim()} por 1 ${profile.secondary_currency}`}>
            <input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} onBlur={save} />
          </Field>
        )}
        <Field label="Impuesto %" hint="Sobre ingresos con factura">
          <input inputMode="decimal" value={tax} onChange={(e) => setTax(e.target.value)} onBlur={save} />
        </Field>
      </div>
    </Card>
  )
}
