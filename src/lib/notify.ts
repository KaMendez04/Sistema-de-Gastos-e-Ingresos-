import { Capacitor } from '@capacitor/core'
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications'
import type { BudgetItem, Category, Projection } from './types'

/**
 * Recordatorios locales: los programa el propio celular, no pasan por ningún servidor.
 * La configuración se guarda solo en este dispositivo.
 */
export interface NotifSettings {
  daily: boolean
  time: string // HH:MM
  month: boolean
  purchases: boolean
}

const KEY = 'mp.notif'
const DEFAULTS: NotifSettings = { daily: false, time: '20:00', month: false, purchases: false }

const ID_DAILY = 1001
const ID_MONTH_START = 1002
const ID_MONTH_END = 1003
const ID_PURCHASES_FROM = 2000 // 2000–2011, uno por mes

export const notificationsSupported = () => Capacitor.isNativePlatform()

export function getNotifSettings(): NotifSettings {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } } catch { return DEFAULTS }
}

function saveNotifSettings(s: NotifSettings) {
  try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* sin almacenamiento */ }
}

/** Pide permiso (Android 13+ lo exige). Devuelve false si la persona lo niega. */
export async function ensurePermission() {
  if (!notificationsSupported()) return false
  let p = await LocalNotifications.checkPermissions()
  if (p.display === 'prompt' || p.display === 'prompt-with-rationale') p = await LocalNotifications.requestPermissions()
  return p.display === 'granted'
}

const base = { smallIcon: 'ic_stat_notify', iconColor: '#C4848F' } satisfies Partial<LocalNotificationSchema>

async function cancel(ids: number[]) {
  if (ids.length) await LocalNotifications.cancel({ notifications: ids.map((id) => ({ id })) })
}

/** Aplica los recordatorios fijos (diario e inicio/cierre de mes) según la configuración. */
export async function applyNotifSettings(s: NotifSettings) {
  saveNotifSettings(s)
  if (!notificationsSupported()) return
  await cancel([ID_DAILY, ID_MONTH_START, ID_MONTH_END])
  const list: LocalNotificationSchema[] = []
  if (s.daily) {
    const [hour, minute] = s.time.split(':').map(Number)
    list.push({
      ...base, id: ID_DAILY, title: '¿Cómo te fue hoy? 🌙',
      body: 'Toma un minuto para anotar lo que gastaste o recibiste.',
      schedule: { on: { hour, minute }, allowWhileIdle: true }, extra: { route: '/movimientos' },
    })
  }
  if (s.month) {
    list.push({
      ...base, id: ID_MONTH_START, title: 'Empieza un mes nuevo ✨',
      body: 'Revisa tu plan del mes: ingresos, gastos y lo que quieres apartar.',
      schedule: { on: { day: 1, hour: 9, minute: 0 }, allowWhileIdle: true }, extra: { route: '/plan' },
    })
    list.push({
      ...base, id: ID_MONTH_END, title: 'El mes está por cerrar',
      body: 'Mira tu reporte: ¿cómo vas contra lo que planeaste?',
      schedule: { on: { day: 28, hour: 19, minute: 0 }, allowWhileIdle: true }, extra: { route: '/reportes' },
    })
  }
  if (list.length) await LocalNotifications.schedule({ notifications: list })
  if (!s.purchases) await cancel(range12())
}

const range12 = () => Array.from({ length: 12 }, (_, i) => ID_PURCHASES_FROM + i)

/**
 * Un aviso el día 1 de cada mes que tenga compras planeadas, con lo que toca comprar.
 * Se recalcula cada vez que cambia el plan del año actual.
 */
export async function syncPurchaseReminders(data: {
  categories: Category[]; items: BudgetItem[]; projections: Projection[]; formatMoney: (n: number) => string
}) {
  if (!notificationsSupported()) return
  await cancel(range12())
  if (!getNotifSettings().purchases) return

  const purchaseCats = new Set(data.categories.filter((c) => c.is_planned_purchases && !c.archived).map((c) => c.id))
  const items = new Map(data.items.filter((i) => purchaseCats.has(i.category_id) && !i.archived).map((i) => [i.id, i]))
  const byMonth = new Map<string, { name: string; amount: number }[]>()
  for (const p of data.projections) {
    const it = items.get(p.item_id)
    if (!it || p.amount <= 0) continue
    const k = p.period.slice(0, 7)
    byMonth.set(k, [...(byMonth.get(k) ?? []), { name: it.name, amount: p.amount }])
  }

  const now = new Date()
  const list: LocalNotificationSchema[] = []
  for (const [month, rows] of byMonth) {
    const [y, m] = month.split('-').map(Number)
    const at = new Date(y, m - 1, 1, 9, 0, 0)
    if (at <= now) continue
    const names = rows.map((r) => `${r.name} (${data.formatMoney(r.amount)})`)
    list.push({
      ...base, id: ID_PURCHASES_FROM + (m - 1),
      title: rows.length === 1 ? 'Este mes tienes una compra planeada 🛍️' : `Este mes tienes ${rows.length} compras planeadas 🛍️`,
      body: names.join(', '),
      largeBody: names.join('\n'),
      schedule: { at, allowWhileIdle: true }, extra: { route: '/compras' },
    })
  }
  if (list.length) await LocalNotifications.schedule({ notifications: list })
}

export async function cancelAllNotifications() {
  saveNotifSettings(DEFAULTS)
  if (!notificationsSupported()) return
  const pending = await LocalNotifications.getPending()
  if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) })
}

/** Al tocar una notificación, abre la pantalla correspondiente. */
export function listenNotificationTaps() {
  if (!notificationsSupported()) return
  LocalNotifications.addListener('localNotificationActionPerformed', (e) => {
    const route = e.notification.extra?.route
    if (typeof route === 'string') window.location.hash = '#' + route
  })
}
