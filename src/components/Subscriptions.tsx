import { useEffect, useMemo, useState } from 'react'
import { Check, Gift, Repeat, Trash2 } from 'lucide-react'
import { Capacitor } from '@capacitor/core'
import { useApp } from '../state/AppState'
import { toBase } from '../lib/budget'
import { dateLabel, money, todayISO } from '../lib/format'
import { ensurePermission } from '../lib/notify'
import {
  deleteSubscription, FREQ_LABEL, lastPayment, monthlyEquivalent, nextCharge, saveSubscription, setSubscriptionActive,
} from '../lib/subscriptions'
import type { Frequency, Subscription, Transaction } from '../lib/types'
import { Card, Empty, Field, Segmented, Select, Sheet } from './ui'
import { TransactionForm, type TxPreset } from './TransactionForm'
import { DateField } from './Pickers'

/** Texto corto del próximo cobro: "hoy", "mañana", "en 4 días · 5 dic"… */
export function chargeText(sub: Subscription, next: { date: string; days: number; overdue: boolean }) {
  const trial = sub.is_trial && next.date === sub.start_date
  if (next.overdue) return { text: `Se cobró el ${dateLabel(next.date)} · sin registrar`, tone: 'neg' as const }
  const when = next.days === 0 ? 'hoy' : next.days === 1 ? 'mañana' : `en ${next.days} días · ${dateLabel(next.date)}`
  return { text: trial ? `Prueba gratis · termina ${when}` : `Se cobra ${when}`, tone: next.days <= 3 ? ('soon' as const) : ('neutral' as const) }
}

export function SubscriptionsView({ adding, setAdding }: { adding: boolean; setAdding: (v: boolean) => void }) {
  const { subscriptions, subscriptionsReady, transactions, pastTransactions, profile, items } = useApp()
  const [editing, setEditing] = useState<Subscription | null>(null)
  const [pay, setPay] = useState<TxPreset | null>(null)
  const txs = useMemo<Transaction[]>(() => [...pastTransactions, ...transactions], [pastTransactions, transactions])
  const today = todayISO()

  if (!profile) return null
  const cur = profile.base_currency

  if (!subscriptionsReady) {
    return (
      <Empty title="Falta activar las suscripciones"
        text="Ejecuta el archivo 0004_subscriptions.sql en el SQL Editor de Supabase y vuelve a abrir la app." />
    )
  }

  const active = subscriptions
    .filter((s) => s.active)
    .map((s) => ({ s, next: nextCharge(s, txs, today) }))
    .sort((a, b) => (a.next?.date ?? '9999').localeCompare(b.next?.date ?? '9999'))
  const inactive = subscriptions.filter((s) => !s.active)
  const rate = Number(profile.default_exchange_rate) || 1
  const perMonth = active.reduce((sum, { s }) => sum + toBase(monthlyEquivalent(s), s.currency, profile, rate), 0)

  return (
    <>
      {active.length > 0 && (
        <Card className="hero small-hero subs-summary">
          <p className="eyebrow">Tus suscripciones cuestan</p>
          <p className="big-number">{money(perMonth, cur)} <span className="muted small">al mes</span></p>
          <p className="muted small">{money(perMonth * 12, cur)} al año · {active.length} {active.length === 1 ? 'activa' : 'activas'}</p>
        </Card>
      )}

      {active.length === 0 && (
        <Empty title="Sin suscripciones"
          text="Agrega Netflix, Spotify, el gimnasio o lo que pagues cada mes o cada año. Te aviso antes de cada cobro."
          action={<button className="btn primary" onClick={() => setAdding(true)}>Agregar suscripción</button>} />
      )}

      <div className="list">
        {active.map(({ s, next }) => {
          const item = items.find((i) => i.id === s.item_id)
          const last = lastPayment(s, txs)
          const changed = last && last.currency === s.currency && Number(last.amount) !== Number(s.amount)
          const status = next ? chargeText(s, next) : null
          const canPay = next && (next.overdue || next.days <= 7)
          return (
            <Card key={s.id} className="sub" onClick={() => setEditing(s)}>
              <div className="sub-top">
                <span className="soft-icon">{s.is_trial && next?.date === s.start_date ? <Gift size={18} /> : <Repeat size={18} />}</span>
                <div className="grow">
                  <p className="cat-name">{s.name}</p>
                  <p className="muted tiny">{FREQ_LABEL[s.frequency]}{s.remind_days >= 0 ? '' : ' · sin aviso'}</p>
                </div>
                <strong>{money(Number(s.amount), s.currency)}</strong>
              </div>
              {status && <span className={`sub-status ${status.tone}`}>{status.text}</span>}
              {changed && (
                <p className="muted tiny">
                  Último cobro: {money(Number(last.amount), last.currency)} ({Number(last.amount) > Number(s.amount) ? 'más' : 'menos'} de lo que tienes guardado)
                </p>
              )}
              {canPay && item && (
                <button className="btn soft small sub-pay" onClick={(e) => {
                  e.stopPropagation()
                  setPay({
                    category_id: item.category_id, item_id: item.id,
                    occurred_on: next.date <= today ? next.date : today,
                    projectedHint: { amount: Number(s.amount), currency: s.currency },
                  })
                }}>
                  <Check size={14} /> Registrar pago
                </button>
              )}
            </Card>
          )
        })}
      </div>

      {inactive.length > 0 && (
        <section>
          <h2 className="section-title small-title">Canceladas</h2>
          <Card className="plan-list">
            {inactive.map((s) => (
              <button key={s.id} className="plan-row plain" onClick={() => setEditing(s)}>
                <span className="soft-icon muted-icon"><Repeat size={16} /></span>
                <div className="grow left"><p className="muted">{s.name}</p></div>
                <span className="muted small">{money(Number(s.amount), s.currency)}</span>
              </button>
            ))}
          </Card>
        </section>
      )}

      <SubscriptionForm open={adding || !!editing} editing={editing} txs={txs}
        onClose={() => { setAdding(false); setEditing(null) }} />
      <TransactionForm open={!!pay} onClose={() => setPay(null)} preset={pay ?? undefined} />
    </>
  )
}

const REMIND_OPTIONS = [
  { value: '-1', label: 'No avisarme' },
  { value: '0', label: 'El mismo día' },
  { value: '1', label: '1 día antes' },
  { value: '3', label: '3 días antes' },
  { value: '7', label: 'Una semana antes' },
]

function SubscriptionForm({ open, editing, txs, onClose }: {
  open: boolean; editing: Subscription | null; txs: Transaction[]; onClose: () => void
}) {
  const { profile, categories, items, reload } = useApp()
  const cats = categories.filter((c) => c.kind === 'expense' && !c.archived && !c.is_planned_purchases)
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [currency, setCurrency] = useState('CRC')
  const [frequency, setFrequency] = useState<Frequency>('monthly')
  const [date, setDate] = useState(todayISO())
  const [trial, setTrial] = useState(false)
  const [remind, setRemind] = useState('1')
  const [categoryId, setCategoryId] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setErr(null)
    const item = items.find((i) => i.id === editing?.item_id)
    setName(editing?.name ?? '')
    setAmount(editing ? String(Number(editing.amount)) : '')
    setCurrency(editing?.currency ?? profile?.base_currency ?? 'CRC')
    setFrequency(editing?.frequency ?? 'monthly')
    setDate(editing?.start_date ?? todayISO())
    setTrial(editing?.is_trial ?? false)
    setRemind(String(editing?.remind_days ?? 1))
    setCategoryId(item?.category_id ?? cats[0]?.id ?? '')
    setNotes(editing?.notes ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing?.id])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const n = Number(amount.replace(',', '.'))
    if (!name.trim()) return setErr('Ponle un nombre, por ejemplo "Netflix".')
    if (!(n >= 0) || amount === '') return setErr('Escribe el monto.')
    if (!date) return setErr(trial ? 'Elige cuándo termina la prueba.' : 'Elige la fecha del próximo cobro.')
    if (!categoryId) return setErr('Crea una categoría de gastos en Ajustes.')
    setBusy(true); setErr(null)
    try {
      if (Number(remind) >= 0 && Capacitor.isNativePlatform()) await ensurePermission()
      await saveSubscription({
        name: name.trim(), amount: n, currency, frequency, start_date: date, is_trial: trial,
        remind_days: Number(remind), notes: notes.trim() || null,
      }, categoryId, editing)
      await reload()
      onClose()
    } catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }

  async function toggleActive() {
    if (!editing) return
    if (editing.active && !confirm(`¿Cancelar "${editing.name}"? Se quita del plan desde este mes y ya no te avisaré. Los pagos que registraste se conservan.`)) return
    setBusy(true)
    try { await setSubscriptionActive(editing, !editing.active, txs); await reload(); onClose() }
    catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }

  async function remove() {
    if (!editing || !confirm(`¿Eliminar "${editing.name}" de tus suscripciones? Los pagos que registraste se conservan en Real.`)) return
    setBusy(true)
    try { await deleteSubscription(editing, txs); await reload(); onClose() }
    catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }

  const currencies = [...new Set([profile?.base_currency ?? 'CRC', profile?.secondary_currency ?? 'USD'])]

  return (
    <Sheet open={open} onClose={onClose} title={editing ? 'Editar suscripción' : 'Nueva suscripción'}>
      <form className="form" onSubmit={submit}>
        <Field label="Nombre"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Netflix, Spotify, gimnasio…" /></Field>
        <div className="row-2">
          <Field label="Monto"><input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ''))} placeholder="0" /></Field>
          <Field label="Moneda"><Select value={currency} onChange={setCurrency} options={currencies.map((c) => ({ value: c, label: c }))} /></Field>
        </div>
        <Field label="¿Cada cuánto se cobra?">
          <Segmented<Frequency> value={frequency} onChange={setFrequency}
            options={[{ value: 'weekly', label: 'Semanal' }, { value: 'monthly', label: 'Mensual' }, { value: 'yearly', label: 'Anual' }]} />
        </Field>
        <label className="check">
          <input type="checkbox" checked={trial} onChange={(e) => setTrial(e.target.checked)} />
          <span>Es una prueba gratis (te aviso antes de que empiecen a cobrar)</span>
        </label>
        <Field label={trial ? 'Termina la prueba (primer cobro)' : 'Próximo cobro'}
          hint={frequency === 'monthly' ? 'Después se repite ese mismo día cada mes.' : frequency === 'yearly' ? 'Después se repite esa misma fecha cada año.' : 'Después se repite cada semana.'}>
          <DateField value={date} onChange={setDate} />
        </Field>
        <div className="row-2">
          <Field label="Avisarme"><Select value={remind} onChange={setRemind} options={REMIND_OPTIONS} /></Field>
          <Field label="Categoría"><Select value={categoryId} onChange={setCategoryId} options={cats.map((c) => ({ value: c.id, label: c.name }))} /></Field>
        </div>
        <Field label="Notas (opcional)"><input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Plan familiar, cuenta compartida…" /></Field>
        <p className="muted tiny">Se agrega sola a tu Plan en la categoría elegida, en los meses en que se cobra.</p>
        {err && <p className="error">{err}</p>}
        <button className="btn primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
        {editing && (
          <div className="form-actions">
            <button type="button" className="btn ghost grow" disabled={busy} onClick={toggleActive}>
              {editing.active ? 'Cancelar suscripción' : 'Reactivar'}
            </button>
            <button type="button" className="btn ghost danger" disabled={busy} onClick={remove}><Trash2 size={16} /> Eliminar</button>
          </div>
        )}
      </form>
    </Sheet>
  )
}
