import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  BookOpen, Car, Check, ChevronDown, CircleHelp, ChevronLeft, ChevronRight, Circle, Coffee, Gift, GraduationCap, Heart, Home, PiggyBank,
  Plane, Receipt, Shield, ShoppingBag, Sparkles, Wallet, X, Smartphone, Dumbbell, PawPrint, Briefcase, type LucideIcon,
} from 'lucide-react'
import { useApp } from '../state/AppState'
import { addMonths, money, periodLabel } from '../lib/format'
import { useLocation } from 'react-router-dom'
import { hasTour, startTour } from '../lib/tour'

export const ICONS: Record<string, LucideIcon> = {
  wallet: Wallet, receipt: Receipt, 'shopping-bag': ShoppingBag, 'piggy-bank': PiggyBank, shield: Shield,
  sparkles: Sparkles, heart: Heart, home: Home, car: Car, gift: Gift, plane: Plane, book: BookOpen,
  coffee: Coffee, phone: Smartphone, gym: Dumbbell, pet: PawPrint, work: Briefcase, study: GraduationCap, circle: Circle,
}

export function CatIcon({ icon, color, size = 36 }: { icon: string; color: string; size?: number }) {
  const I = ICONS[icon] ?? Circle
  return (
    <span className="cat-icon" style={{ width: size, height: size, background: color + '55', color: 'var(--text)' }}>
      <I size={size * 0.48} strokeWidth={1.8} />
    </span>
  )
}

export function Card({ children, className = '', onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return (
    <div className={`card ${onClick ? 'clickable' : ''} ${className}`} onClick={onClick}>
      {children}
    </div>
  )
}

export function Progress({ value, max, color }: { value: number; max: number; color?: string }) {
  const ratio = max > 0 ? Math.min(value / max, 1) : value > 0 ? 1 : 0
  const over = max > 0 && value > max
  return (
    <div className="progress">
      <div
        className="progress-fill"
        style={{ width: `${ratio * 100}%`, background: over ? 'var(--negative)' : color ?? 'var(--accent)' }}
      />
    </div>
  )
}

/** Badge que muestra si la diferencia proyectado vs real es positiva o negativa */
export function Variance({ value, currency, label = true }: { value: number; currency: string; label?: boolean }) {
  if (Math.abs(value) < 0.005) return <span className="badge neutral">{label ? 'En lo justo' : money(0, currency)}</span>
  const good = value > 0
  return (
    <span className={`badge ${good ? 'pos' : 'neg'}`}>
      {money(value, currency, { sign: true })}
    </span>
  )
}

export function MonthSwitcher() {
  const { period, setPeriod } = useApp()
  return (
    <div className="month-switcher">
      <button className="icon-btn" aria-label="Mes anterior" onClick={() => setPeriod(addMonths(period, -1))}>
        <ChevronLeft size={20} />
      </button>
      <span className="month-label">{periodLabel(period)}</span>
      <button className="icon-btn" aria-label="Mes siguiente" onClick={() => setPeriod(addMonths(period, 1))}>
        <ChevronRight size={20} />
      </button>
    </div>
  )
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const prevBodyOverflow = document.body.style.overflow
    const prevHtmlOverflow = document.documentElement.style.overflow
    const prevTouchAction = document.body.style.touchAction

    document.body.classList.add('modal-open')
    document.body.style.overflow = 'hidden'
    document.documentElement.style.overflow = 'hidden'
    document.body.style.touchAction = 'none'

    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.classList.remove('modal-open')
      document.body.style.overflow = prevBodyOverflow
      document.documentElement.style.overflow = prevHtmlOverflow
      document.body.style.touchAction = prevTouchAction
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div
      className="sheet-backdrop"
      onClick={onClose}
      onTouchMove={(e) => {
        if (e.target === e.currentTarget) e.preventDefault()
      }}
    >
      <div className="sheet" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-head">
          <h3>{title}</h3>
          <button className="icon-btn" aria-label="Cerrar" onClick={onClose}><X size={20} /></button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  )
}

export function Select({
  value,
  onChange,
  options,
  placeholder = 'Seleccionar...',
  disabled = false,
}: {
  value: string
  onChange: (val: string) => void
  options: { value: string; label: string; sublabel?: string }[]
  placeholder?: string
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [dropUp, setDropUp] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const selected = options.find((o) => o.value === value)

  const toggleOpen = () => {
    if (disabled) return
    if (!open && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect()
      const spaceBelow = window.innerHeight - rect.bottom
      setDropUp(spaceBelow < 240 && rect.top > 240)
    }
    setOpen((prev) => !prev)
  }

  useEffect(() => {
    if (!open) return
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('touchstart', handleOutside)
    window.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('touchstart', handleOutside)
      window.removeEventListener('keydown', handleEsc)
    }
  }, [open])

  return (
    <div className={`custom-select ${disabled ? 'disabled' : ''} ${open ? 'is-open' : ''}`} ref={containerRef}>
      <button
        type="button"
        className={`custom-select-trigger ${open ? 'active' : ''}`}
        onClick={toggleOpen}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
      >
        <span className={`custom-select-value ${!selected ? 'placeholder' : ''}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown size={18} className={`custom-select-arrow ${open ? 'rotated' : ''}`} />
      </button>

      {open && (
        <div className={`custom-select-menu ${dropUp ? 'drop-up' : ''}`} role="listbox">
          {options.map((opt) => {
            const isSelected = opt.value === value
            return (
              <div
                key={opt.value}
                className={`custom-select-option ${isSelected ? 'selected' : ''}`}
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(opt.value)
                  setOpen(false)
                }}
              >
                <div className="custom-select-option-text">
                  <span className="custom-select-option-label">{opt.label}</span>
                  {opt.sublabel && <span className="custom-select-option-sublabel">{opt.sublabel}</span>}
                </div>
                {isSelected && <Check size={16} className="custom-select-check" />}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </div>
  )
}

export function Empty({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <Sparkles size={22} strokeWidth={1.5} />
      <p className="empty-title">{title}</p>
      {text && <p className="muted small">{text}</p>}
      {action}
    </div>
  )
}

export function PageHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <header className="page-header">
      <div>
        {subtitle && <p className="eyebrow">{subtitle}</p>}
        <h1>{title}</h1>
      </div>
      <div className="header-actions">
        <HelpButton />
        {right}
      </div>
    </header>
  )
}

export function Segmented<T extends string>({ value, options, onChange }: {
  value: T; options: { value: T; label: string }[]; onChange: (v: T) => void
}) {
  return (
    <div className="segmented">
      {options.map((o) => (
        <button key={o.value} className={o.value === value ? 'active' : ''} onClick={() => onChange(o.value)} type="button">
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Botón "?" que abre la guía paso a paso de la pantalla actual. */
export function HelpButton() {
  const { pathname } = useLocation()
  if (!hasTour(pathname)) return null
  return (
    <button className="icon-btn" data-tour="help" aria-label="Ver guía de esta pantalla"
      onClick={() => startTour(pathname)}>
      <CircleHelp size={20} strokeWidth={1.7} />
    </button>
  )
}
