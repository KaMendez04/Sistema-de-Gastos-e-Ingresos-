import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Clock, Minus, Plus } from 'lucide-react'
import { HexColorPicker } from 'react-colorful'
import { todayISO } from '../lib/format'

/**
 * Selectores con el estilo de la app (en vez de los del sistema, que no combinan):
 * fecha, mes, hora y color. Se despliegan debajo del campo, igual que el selector de opciones.
 */

const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
const MONTHS_SHORT = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
const pad = (n: number) => String(n).padStart(2, '0')
const iso = (y: number, m0: number, d: number) => `${y}-${pad(m0 + 1)}-${pad(d)}`

/** Cierra al tocar fuera o con Escape */
function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const out = (e: MouseEvent | TouchEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close() }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    document.addEventListener('mousedown', out)
    document.addEventListener('touchstart', out)
    window.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', out)
      document.removeEventListener('touchstart', out)
      window.removeEventListener('keydown', esc)
    }
  }, [open, close])
  return ref
}

function Trigger({ open, onClick, icon, children, placeholder }: {
  open: boolean; onClick: () => void; icon: ReactNode; children?: ReactNode; placeholder?: boolean
}) {
  return (
    <button type="button" className={`custom-select-trigger picker-trigger ${open ? 'active' : ''}`} onClick={onClick} aria-expanded={open}>
      <span className="picker-icon">{icon}</span>
      <span className={`custom-select-value ${placeholder ? 'placeholder' : ''}`}>{children}</span>
      <ChevronDown size={18} className={`custom-select-arrow ${open ? 'rotated' : ''}`} />
    </button>
  )
}

// ---------- Fecha ----------
export function longDate(value: string) {
  if (!value) return ''
  const [y, m, d] = value.split('-').map(Number)
  const t = todayISO()
  const label = `${d} de ${MONTHS[m - 1].toLowerCase()} de ${y}`
  return value === t ? `Hoy · ${label}` : label
}

export function DateField({ value, onChange, quick = false }: { value: string; onChange: (v: string) => void; quick?: boolean }) {
  const [open, setOpen] = useState(false)
  const ref = useDismiss(open, () => setOpen(false))
  const today = todayISO()
  const base = value || today
  const [view, setView] = useState(() => ({ y: Number(base.slice(0, 4)), m0: Number(base.slice(5, 7)) - 1 }))
  useEffect(() => { if (open) setView({ y: Number(base.slice(0, 4)), m0: Number(base.slice(5, 7)) - 1 }) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const first = new Date(view.y, view.m0, 1)
  const lead = (first.getDay() + 6) % 7 // lunes primero
  const days = new Date(view.y, view.m0 + 1, 0).getDate()
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  const move = (n: number) => setView((v) => { const d = new Date(v.y, v.m0 + n, 1); return { y: d.getFullYear(), m0: d.getMonth() } })
  const pick = (v: string) => { onChange(v); setOpen(false) }
  const yesterday = (() => { const d = new Date(); d.setDate(d.getDate() - 1); return iso(d.getFullYear(), d.getMonth(), d.getDate()) })()

  return (
    <div className="picker" ref={ref}>
      <Trigger open={open} onClick={() => setOpen((o) => !o)} icon={<CalendarDays size={17} />} placeholder={!value}>
        {value ? longDate(value) : 'Elegir fecha'}
      </Trigger>
      {open && (
        <div className="picker-panel" role="dialog" aria-label="Calendario">
          <div className="picker-nav">
            <button type="button" className="icon-btn small" aria-label="Mes anterior" onClick={() => move(-1)}><ChevronLeft size={18} /></button>
            <span className="picker-title">{MONTHS[view.m0]} {view.y}</span>
            <button type="button" className="icon-btn small" aria-label="Mes siguiente" onClick={() => move(1)}><ChevronRight size={18} /></button>
          </div>
          <div className="cal-grid">
            {WEEKDAYS.map((w, i) => <span key={i} className="cal-wd">{w}</span>)}
            {cells.map((d, i) => {
              if (d === null) return <span key={i} />
              const v = iso(view.y, view.m0, d)
              return (
                <button key={i} type="button" onClick={() => pick(v)}
                  className={`cal-day ${v === value ? 'selected' : ''} ${v === today ? 'today' : ''}`}
                  aria-label={longDate(v)} aria-pressed={v === value}>{d}</button>
              )
            })}
          </div>
          <div className="picker-quick">
            <button type="button" className="chip" onClick={() => pick(today)}>Hoy</button>
            {quick && <button type="button" className="chip" onClick={() => pick(yesterday)}>Ayer</button>}
          </div>
        </div>
      )}
    </div>
  )
}

// ---------- Mes ----------
/** value en formato 'YYYY-MM' */
export function MonthField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useDismiss(open, () => setOpen(false))
  const [y, m] = value.split('-').map(Number)
  const [year, setYear] = useState(y)
  useEffect(() => { if (open) setYear(y) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const now = new Date()
  return (
    <div className="picker" ref={ref}>
      <Trigger open={open} onClick={() => setOpen((o) => !o)} icon={<CalendarDays size={17} />}>
        {MONTHS[m - 1]} {y}
      </Trigger>
      {open && (
        <div className="picker-panel" role="dialog" aria-label="Elegir mes">
          <div className="picker-nav">
            <button type="button" className="icon-btn small" aria-label="Año anterior" onClick={() => setYear(year - 1)}><ChevronLeft size={18} /></button>
            <span className="picker-title">{year}</span>
            <button type="button" className="icon-btn small" aria-label="Año siguiente" onClick={() => setYear(year + 1)}><ChevronRight size={18} /></button>
          </div>
          <div className="month-grid">
            {MONTHS_SHORT.map((label, i) => (
              <button key={i} type="button"
                className={`month-cell ${year === y && i + 1 === m ? 'selected' : ''} ${year === now.getFullYear() && i === now.getMonth() ? 'today' : ''}`}
                onClick={() => { onChange(`${year}-${pad(i + 1)}`); setOpen(false) }}>{label}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ---------- Hora ----------
export function timeLabel(v: string) {
  const [h, min] = v.split(':').map(Number)
  const h12 = h % 12 || 12
  return `${h12}:${pad(min)} ${h < 12 ? 'a. m.' : 'p. m.'}`
}

/** value en formato 'HH:MM' (24 h). Se muestra en formato de 12 horas. */
export function TimeField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useDismiss(open, () => setOpen(false))
  const [h, min] = value.split(':').map(Number)
  const set = (hh: number, mm: number) => onChange(`${pad(((hh % 24) + 24) % 24)}:${pad(((mm % 60) + 60) % 60)}`)
  const pm = h >= 12
  const presets = ['07:00', '12:00', '18:00', '20:00', '21:00', '22:00']
  return (
    <div className="picker" ref={ref}>
      <Trigger open={open} onClick={() => setOpen((o) => !o)} icon={<Clock size={17} />}>{timeLabel(value)}</Trigger>
      {open && (
        <div className="picker-panel" role="dialog" aria-label="Elegir hora">
          <div className="time-row">
            <div className="stepper">
              <button type="button" className="icon-btn small" aria-label="Menos una hora" onClick={() => set(h - 1, min)}><Minus size={16} /></button>
              <span className="stepper-value">{h % 12 || 12}</span>
              <button type="button" className="icon-btn small" aria-label="Más una hora" onClick={() => set(h + 1, min)}><Plus size={16} /></button>
            </div>
            <span className="time-colon">:</span>
            <div className="stepper">
              <button type="button" className="icon-btn small" aria-label="Menos 5 minutos" onClick={() => set(h, min - 5)}><Minus size={16} /></button>
              <span className="stepper-value">{pad(min)}</span>
              <button type="button" className="icon-btn small" aria-label="Más 5 minutos" onClick={() => set(h, min + 5)}><Plus size={16} /></button>
            </div>
            <div className="ampm">
              <button type="button" className={!pm ? 'on' : ''} onClick={() => pm && set(h - 12, min)}>a. m.</button>
              <button type="button" className={pm ? 'on' : ''} onClick={() => !pm && set(h + 12, min)}>p. m.</button>
            </div>
          </div>
          <div className="picker-quick wrap">
            {presets.map((p) => (
              <button key={p} type="button" className={`chip ${p === value ? 'on' : ''}`} onClick={() => { onChange(p); setOpen(false) }}>{timeLabel(p)}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ---------- Color ----------
/** Selector de color libre (react-colorful) con el estilo de la app. */
export function ColorWheel({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="color-wheel">
      <HexColorPicker color={value} onChange={(c) => onChange(c.toUpperCase())} />
    </div>
  )
}
