import { supabase } from './supabase'
import { addMonths, currentPeriod, periodOf, todayISO } from './format'
import { archiveItem, deleteProjections, saveItem, setProjectionMany, unarchiveItem } from './api'
import type { BudgetItem, Frequency, Subscription, Transaction } from './types'

/**
 * Suscripciones. Cada una tiene su propio rubro en el plan: la app llena sola
 * lo proyectado de los próximos 12 meses según la frecuencia, y los pagos se
 * registran como movimientos de ese rubro (así entran en el colchón, los
 * reportes y la comparación con lo real).
 */

export const FREQ_LABEL: Record<Frequency, string> = { weekly: 'Semanal', monthly: 'Mensual', yearly: 'Anual' }
const HORIZON_MONTHS = 12
const DAY = 86_400_000

// ---------- Fechas (siempre en UTC para evitar saltos por zona horaria) ----------
const toDate = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)) }
const toISO = (d: Date) => d.toISOString().slice(0, 10)
const daysIn = (y: number, m0: number) => new Date(Date.UTC(y, m0 + 1, 0)).getUTCDate()

/** Fecha del cobro número k (0 = start_date). Ajusta días que no existen (31 → 30, 29 feb → 28). */
export function occurrence(sub: Pick<Subscription, 'start_date' | 'frequency'>, k: number): string {
  const s = toDate(sub.start_date)
  if (sub.frequency === 'weekly') return toISO(new Date(s.getTime() + k * 7 * DAY))
  const y = s.getUTCFullYear() + (sub.frequency === 'yearly' ? k : 0)
  const m0 = s.getUTCMonth() + (sub.frequency === 'monthly' ? k : 0)
  const yy = y + Math.floor(m0 / 12)
  const mm = ((m0 % 12) + 12) % 12
  return toISO(new Date(Date.UTC(yy, mm, Math.min(s.getUTCDate(), daysIn(yy, mm)))))
}

/** Cobros entre dos fechas (incluidas). */
export function occurrencesBetween(sub: Pick<Subscription, 'start_date' | 'frequency'>, from: string, to: string) {
  const out: string[] = []
  for (let k = 0; k < 2000; k++) {
    const d = occurrence(sub, k)
    if (d > to) break
    if (d >= from) out.push(d)
  }
  return out
}

export const daysUntil = (iso: string, today = todayISO()) => Math.round((toDate(iso).getTime() - toDate(today).getTime()) / DAY)

/** ¿Ese cobro ya tiene un pago registrado? (mismo mes; en semanales, ±3 días) */
export function isPaid(sub: Subscription, occ: string, txs: Transaction[]) {
  const mine = txs.filter((t) => t.item_id && t.item_id === sub.item_id)
  if (sub.frequency === 'weekly') return mine.some((t) => Math.abs(daysUntil(t.occurred_on, occ)) <= 3)
  return mine.some((t) => periodOf(t.occurred_on) === periodOf(occ))
}

/** El cobro que toca atender: el primero sin pagar (incluye atrasados de hasta ~40 días). */
export function nextCharge(sub: Subscription, txs: Transaction[], today = todayISO()) {
  const from = toISO(new Date(toDate(today).getTime() - 40 * DAY))
  for (let k = 0; k < 2000; k++) {
    const occ = occurrence(sub, k)
    if (occ < from) continue
    if (occ <= today && isPaid(sub, occ, txs)) continue
    return { date: occ, days: daysUntil(occ, today), overdue: occ < today }
  }
  return null
}

/** Lo que cuesta al mes, en su moneda. */
export function monthlyEquivalent(sub: Pick<Subscription, 'amount' | 'frequency'>) {
  const a = Number(sub.amount)
  return sub.frequency === 'monthly' ? a : sub.frequency === 'yearly' ? a / 12 : (a * 52) / 12
}

/** Último pago registrado (para avisar si el precio cambió). */
export function lastPayment(sub: Subscription, txs: Transaction[]) {
  return txs.filter((t) => t.item_id && t.item_id === sub.item_id).sort((a, b) => b.occurred_on.localeCompare(a.occurred_on))[0] ?? null
}

// ---------- Guardar y sincronizar con el plan ----------
export type SubInput = Pick<Subscription, 'name' | 'amount' | 'currency' | 'frequency' | 'start_date' | 'is_trial' | 'remind_days' | 'notes'>

/** Llena lo proyectado de los próximos 12 meses y quita los meses sin cobro. */
export async function syncProjections(sub: Subscription) {
  if (!sub.item_id || !sub.active) return
  const first = currentPeriod()
  const periods = Array.from({ length: HORIZON_MONTHS + 1 }, (_, i) => addMonths(first, i))
  const byAmount = new Map<number, string[]>()
  const empty: string[] = []
  for (const p of periods) {
    const count = occurrencesBetween(sub, p, toISO(new Date(toDate(addMonths(p, 1)).getTime() - DAY))).length
    const total = Math.round(count * Number(sub.amount) * 100) / 100
    if (total > 0) byAmount.set(total, [...(byAmount.get(total) ?? []), p])
    else empty.push(p)
  }
  for (const [amount, ps] of byAmount) await setProjectionMany(sub.item_id, ps, amount)
  await deleteProjections(sub.item_id, empty)
}

/** Quita lo proyectado desde este mes (deja el mes actual si ya se pagó). */
async function clearFuture(sub: Subscription, txs: Transaction[]) {
  if (!sub.item_id) return
  const now = currentPeriod()
  const paidThisMonth = txs.some((t) => t.item_id === sub.item_id && periodOf(t.occurred_on) === now)
  const periods = Array.from({ length: HORIZON_MONTHS + 1 }, (_, i) => addMonths(now, i)).filter((p) => !(p === now && paidThisMonth))
  await deleteProjections(sub.item_id, periods)
}

export async function saveSubscription(input: SubInput, categoryId: string, existing?: Subscription | null) {
  let itemId = existing?.item_id ?? null
  const itemPatch: Partial<BudgetItem> = { name: input.name, currency: input.currency, category_id: categoryId, calc_type: 'fixed', notes: 'Suscripción' }
  if (itemId) await saveItem(itemPatch, itemId)
  else itemId = (await saveItem(itemPatch))?.id ?? null

  const row = { ...input, item_id: itemId }
  const { data, error } = existing
    ? await supabase.from('subscriptions').update(row).eq('id', existing.id).select().single<Subscription>()
    : await supabase.from('subscriptions').insert(row).select().single<Subscription>()
  if (error) throw new Error(error.message)
  // Si cambió la fecha o la frecuencia, se rehacen los meses
  if (data.active) await syncProjections(data)
  return data
}

export async function setSubscriptionActive(sub: Subscription, active: boolean, txs: Transaction[]) {
  const { data, error } = await supabase.from('subscriptions').update({ active }).eq('id', sub.id).select().single<Subscription>()
  if (error) throw new Error(error.message)
  if (!sub.item_id) return
  if (active) { await unarchiveItem(sub.item_id); await syncProjections(data) }
  else { await clearFuture(sub, txs); await archiveItem(sub.item_id) }
}

/** Borra la suscripción. Los pagos ya registrados se conservan en tus movimientos. */
export async function deleteSubscription(sub: Subscription, txs: Transaction[]) {
  if (sub.item_id) { await clearFuture(sub, txs); await archiveItem(sub.item_id) }
  const { error } = await supabase.from('subscriptions').delete().eq('id', sub.id)
  if (error) throw new Error(error.message)
}

/** Una vez al día, alarga el plan de las suscripciones activas para que siempre haya 12 meses. */
export async function extendHorizonDaily(subs: Subscription[]) {
  const KEY = 'mp.subs.synced'
  const today = todayISO()
  try { if (localStorage.getItem(KEY) === today) return false } catch { /* sin almacenamiento */ }
  const active = subs.filter((x) => x.active)
  for (const s of active) await syncProjections(s)
  try { localStorage.setItem(KEY, today) } catch { /* sin almacenamiento */ }
  return active.length > 0
}
