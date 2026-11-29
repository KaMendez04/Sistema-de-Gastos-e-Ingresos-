const SYMBOLS: Record<string, string> = { CRC: '₡', USD: '$', EUR: '€', MXN: '$', COP: '$', GBP: '£' }

export const CURRENCY_OPTIONS = [
  { value: 'CRC', label: 'CRC', sublabel: 'Colón costarricense (₡)' },
  { value: 'USD', label: 'USD', sublabel: 'Dólar estadounidense ($)' },
  { value: 'EUR', label: 'EUR', sublabel: 'Euro (€)' },
  { value: 'MXN', label: 'MXN', sublabel: 'Peso mexicano ($)' },
  { value: 'COP', label: 'COP', sublabel: 'Peso colombiano ($)' },
  { value: 'GBP', label: 'GBP', sublabel: 'Libra esterlina (£)' },
]

export const currencySymbol = (c: string) => SYMBOLS[c] ?? c + ' '

export function money(value: number, currency = 'CRC', opts: { sign?: boolean; compact?: boolean } = {}) {
  const abs = Math.abs(value)
  const digits = currency === 'CRC' || abs >= 10000 ? 0 : 2
  const n = opts.compact && abs >= 1000
    ? new Intl.NumberFormat('es-CR', { notation: 'compact', maximumFractionDigits: 1 }).format(abs)
    : new Intl.NumberFormat('es-CR', { minimumFractionDigits: 0, maximumFractionDigits: digits }).format(abs)
  const sign = value < 0 ? '−' : opts.sign && value > 0 ? '+' : ''
  return `${sign}${currencySymbol(currency)}${n}`
}

export const pct = (v: number) =>
  new Intl.NumberFormat('es-CR', { style: 'percent', maximumFractionDigits: 1 }).format(isFinite(v) ? v : 0)

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/** 'YYYY-MM-01' del mes actual */
export function currentPeriod(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

export function addMonths(period: string, n: number) {
  const [y, m] = period.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return currentPeriod(d)
}

export function periodLabel(period: string, short = false) {
  const [y, m] = period.split('-').map(Number)
  return short ? `${MONTHS_SHORT[m - 1]}` : `${MONTHS[m - 1]} ${y}`
}

export const periodOf = (date: string) => date.slice(0, 7) + '-01'
export const yearOf = (period: string) => Number(period.slice(0, 4))

export function yearPeriods(year: number) {
  return Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}-01`)
}

export function todayISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function dateLabel(iso: string) {
  const [, m, d] = iso.split('-').map(Number)
  return `${d} ${MONTHS_SHORT[m - 1]}`
}
