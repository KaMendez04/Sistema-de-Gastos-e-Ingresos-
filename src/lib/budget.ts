/**
 * Motor de cálculo del presupuesto.
 *
 * Replica la lógica de una hoja de presupuesto mensual por "sobres":
 *   Ingresos (+ impuesto cobrado)                     -> lo que entra
 *   − Gastos comprometidos (obligaciones, metas)      -> Dinero libre
 *   − Sobres (ahorro, emergencias, personales)        -> Colchón libre (remanente)
 *   + Sobrante del mes anterior (lo que no se gastó ni se ahorró)
 *
 * Para cada rubro se compara lo PROYECTADO contra lo REAL (movimientos).
 * Todo se convierte a la moneda base usando el tipo de cambio del mes.
 */
import type { BudgetItem, BudgetMonth, Category, Profile, Projection, Transaction, CategoryKind } from './types'
import { addMonths, periodOf } from './format'

export interface MonthSettings {
  exchangeRate: number
  taxRate: number
}

export interface ItemLine {
  item: BudgetItem
  category: Category
  projected: number // en moneda base
  actual: number // en moneda base
  variance: number // positivo = bueno
  rawProjected: number // en moneda/horas del rubro
  autoTax: number // impuesto sumado automáticamente (solo rubros is_tax_payment)
  transactions: Transaction[]
}

export interface CategoryLine {
  category: Category
  projected: number
  actual: number
  variance: number
  items: ItemLine[]
  loose: Transaction[] // movimientos de la categoría sin rubro
}

export interface MonthSummary {
  period: string
  settings: MonthSettings
  categories: CategoryLine[]
  taxProjected: number
  taxActual: number
  income: Totals
  expenses: Totals
  free: Totals // ingresos − gastos
  allocations: Totals
  buffer: Totals // dinero libre − sobres (incluye el sobrante del mes anterior)
  carryIn: number // sobrante que viene del mes anterior
}

export interface Totals {
  projected: number
  actual: number
}

export function monthSettings(period: string, months: BudgetMonth[], profile: Profile): MonthSettings {
  const m = months.find((x) => x.period === period)
  return {
    exchangeRate: Number(m?.exchange_rate ?? profile.default_exchange_rate ?? 1),
    taxRate: Number(m?.tax_rate ?? profile.default_tax_rate ?? 0),
  }
}

export function toBase(amount: number, currency: string, profile: Profile, rate: number) {
  if (currency === profile.base_currency) return amount
  if (currency === profile.secondary_currency) return amount * rate
  return amount
}

/** Monto proyectado del rubro en su propia moneda (horas × tarifa si aplica). */
export function itemProjectedRaw(item: BudgetItem, p?: Projection) {
  const v = Number(p?.amount ?? 0)
  return item.calc_type === 'hourly' ? v * Number(item.unit_rate ?? 0) : v
}

export function variance(direction: Category['direction'], projected: number, actual: number) {
  return direction === 'more_is_better' ? actual - projected : projected - actual
}

export function summarizeMonth(args: {
  period: string
  profile: Profile
  categories: Category[]
  items: BudgetItem[]
  months: BudgetMonth[]
  projections: Projection[]
  transactions: Transaction[]
  carryIn?: number
}): MonthSummary {
  const { period, profile, categories, items, months } = args
  const settings = monthSettings(period, months, profile)
  const rate = settings.exchangeRate
  const projections = args.projections.filter((p) => p.period === period)
  const txs = args.transactions.filter((t) => periodOf(t.occurred_on) === period)
  const txBase = (t: Transaction) => toBase(Number(t.amount), t.currency, profile, rate)

  const activeCats = categories.filter((c) => !c.archived).sort((a, b) => a.sort_order - b.sort_order)
  const catById = new Map(categories.map((c) => [c.id, c]))

  // 1) Impuesto cobrado: % sobre los ingresos marcados como "gravables"
  let taxableProjected = 0
  let taxableActual = 0
  for (const item of items) {
    if (!item.taxable || catById.get(item.category_id)?.kind !== 'income') continue
    const p = projections.find((x) => x.item_id === item.id)
    taxableProjected += toBase(itemProjectedRaw(item, p), item.currency, profile, rate)
    taxableActual += txs.filter((t) => t.item_id === item.id).reduce((s, t) => s + txBase(t), 0)
  }
  const taxProjected = (taxableProjected * settings.taxRate) / 100
  const taxActual = (taxableActual * settings.taxRate) / 100

  // 2) Líneas por categoría y rubro
  const lines: CategoryLine[] = activeCats.map((category) => {
    const catItems = items
      .filter((i) => i.category_id === category.id && !i.archived)
      .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name))

    const itemLines: ItemLine[] = catItems.map((item) => {
      const p = projections.find((x) => x.item_id === item.id)
      const rawProjected = itemProjectedRaw(item, p)
      const autoTax = item.is_tax_payment ? taxProjected : 0
      const projected = toBase(rawProjected, item.currency, profile, rate) + autoTax
      const itemTxs = txs.filter((t) => t.item_id === item.id)
      const actual = itemTxs.reduce((s, t) => s + txBase(t), 0)
      return {
        item, category, projected, actual, rawProjected, autoTax,
        variance: variance(category.direction, projected, actual),
        transactions: itemTxs,
      }
    })

    const loose = txs.filter((t) => t.category_id === category.id && (!t.item_id || !catItems.some((i) => i.id === t.item_id)))
    let projected = itemLines.reduce((s, l) => s + l.projected, 0)
    let actual = itemLines.reduce((s, l) => s + l.actual, 0) + loose.reduce((s, t) => s + txBase(t), 0)

    // El impuesto cobrado se suma a la primera categoría de ingresos
    if (category.kind === 'income' && category.id === activeCats.find((c) => c.kind === 'income')?.id) {
      projected += taxProjected
      actual += taxActual
    }
    return { category, projected, actual, variance: variance(category.direction, projected, actual), items: itemLines, loose }
  })

  const sumKind = (kind: CategoryKind): Totals => ({
    projected: lines.filter((l) => l.category.kind === kind).reduce((s, l) => s + l.projected, 0),
    actual: lines.filter((l) => l.category.kind === kind).reduce((s, l) => s + l.actual, 0),
  })

  const income = sumKind('income')
  const expenses = sumKind('expense')
  const allocations = sumKind('allocation')
  const carryIn = Math.max(0, args.carryIn ?? 0)
  const free = { projected: income.projected + carryIn - expenses.projected, actual: income.actual + carryIn - expenses.actual }
  const buffer = { projected: free.projected - allocations.projected, actual: free.actual - allocations.actual }

  return { period, settings, categories: lines, taxProjected, taxActual, income, expenses, free, allocations, buffer, carryIn }
}

/**
 * Sobrante que pasa de un mes al siguiente.
 *
 * Lo que quedó en el colchón REAL de un mes (lo que entró, menos lo gastado y lo
 * apartado en sobres) se suma al mes siguiente. Si tampoco se usa, sigue pasando.
 * Solo pasan los sobrantes: si un mes cerró en negativo, el siguiente empieza en 0.
 *
 * Devuelve, para cada mes desde el primer movimiento hasta `until`, cuánto le llega.
 */
export function carryOvers(args: {
  until: string
  profile: Profile
  categories: Category[]
  items: BudgetItem[]
  months: BudgetMonth[]
  transactions: Transaction[]
}): Map<string, number> {
  const result = new Map<string, number>()
  if (!args.transactions.length) return result
  let period = args.transactions.reduce((min, t) => {
    const p = periodOf(t.occurred_on)
    return p < min ? p : min
  }, args.until)
  let carry = 0
  // Lo real no depende de lo proyectado, así que no hacen falta las proyecciones
  while (period <= args.until) {
    result.set(period, carry)
    const s = summarizeMonth({ ...args, period, projections: [], carryIn: carry })
    carry = Math.max(0, s.buffer.actual)
    period = addMonths(period, 1)
  }
  return result
}
