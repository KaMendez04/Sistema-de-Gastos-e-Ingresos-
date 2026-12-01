import { driver, type DriveStep } from 'driver.js'
import 'driver.js/dist/driver.css'
import { createElement } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import {
  ArrowLeftRight, BarChart3, Bell, CalendarDays, ChartColumn, CircleHelp, CopyPlus, Download, Fingerprint, Hand,
  LayoutList, ListChecks, Palette, PiggyBank, Plus, Receipt, Scale, Settings, ShieldCheck, ShoppingBag, Sparkles,
  Tags, Wallet, type LucideIcon,
} from 'lucide-react'

/**
 * Guías paso a paso (driver.js, licencia MIT). Una por pantalla.
 * Si un elemento no está en pantalla (por ejemplo, una lista vacía), ese paso se salta.
 */
type Step = { el?: string; title: string; text: string }

const TOURS: Record<string, Step[]> = {
  '/': [
    { title: 'Bienvenida', text: 'Esta app funciona en tres pasos: <b>planeas</b> el mes, <b>registras</b> lo que pasa de verdad y <b>comparas</b>. Te muestro dónde está cada cosa.' },
    { el: '.month-switcher', title: 'El mes', text: 'Todo lo que ves es del mes elegido. Usa las flechas para moverte entre meses.' },
    { el: '.hero', title: 'Colchón libre', text: 'Es lo que te sobra después de pagar gastos y apartar para ahorros y metas. Arriba ves lo <b>planeado</b>; abajo, lo <b>real</b>.' },
    { el: '.stats', title: 'Ingresos y gastos', text: 'El total que planeaste recibir y gastar este mes.' },
    { el: '.cat-row', title: 'Tus categorías', text: 'Cada barra compara lo gastado contra lo planeado. <b>Verde</b> = vas mejor que el plan; <b>rojo</b> = te pasaste.' },
    { el: '.fab', title: 'Registrar algo', text: 'Toca aquí cada vez que te entre o salga dinero.' },
    { el: '.tabbar a[href="#/plan"]', title: 'Plan', text: 'Aquí armas lo proyectado: salario, cuentas, ahorro…' },
    { el: '.tabbar a[href="#/movimientos"]', title: 'Real', text: 'La lista de todo lo que registraste.' },
    { el: '.tabbar a[href="#/compras"]', title: 'Compras', text: 'Lo que planeas comprar. Cuando lo compres, anotas el precio real y la app te dice si gastaste más o menos.' },
    { el: '.tabbar a[href="#/reportes"]', title: 'Reportes', text: 'Gráficos del mes y del año.' },
    { el: '[data-tour="settings"]', title: 'Ajustes', text: 'Colores, moneda, bloqueo con huella, recordatorios, exportar tus datos y más.' },
    { el: '[data-tour="help"]', title: '¿Dudas?', text: 'En cada pantalla está este botón para ver su guía otra vez.' },
  ],
  '/plan': [
    { title: 'El plan', text: 'Aquí defines lo que <b>esperas</b> que pase este mes. Luego lo comparas con lo real.' },
    { el: '.month-switcher', title: 'Mes', text: 'Cada mes tiene su propio plan.' },
    { el: '.section-head', title: 'Categorías', text: 'Tu plan se divide en categorías: ingresos, obligaciones, metas, ahorro… Puedes crear o cambiar las tuyas en Ajustes.' },
    { el: '.plan-list', title: 'Rubros', text: 'Cada línea es un rubro con su monto proyectado. Tócalo para editarlo.' },
    { el: '.month-settings', title: 'Tipo de cambio e impuesto', text: 'Si cobras en otra moneda o pagas un impuesto, ajústalo por mes aquí.' },
    { title: 'Copiar meses', text: 'Al final puedes copiar el plan al siguiente mes para no escribirlo de nuevo.' },
  ],
  '/movimientos': [
    { title: 'Lo real', text: 'Aquí queda todo lo que realmente entró o salió.' },
    { el: '.month-switcher', title: 'Mes', text: 'Elige el mes que quieres revisar.' },
    { el: '.tx-list', title: 'Movimientos', text: 'Toca uno para editarlo o borrarlo.' },
    { el: '.fab', title: 'Agregar', text: 'Registra un ingreso o un gasto. Si lo ligas a un rubro del plan, te dice cuánto te desviaste.' },
  ],
  '/compras': [
    { title: 'Compras planeadas', text: 'Las cosas que quieres comprar y para cuándo.' },
    { el: '.small-hero', title: 'Resumen', text: 'Cuánto planeaste y cuánto llevas gastado en compras.' },
    { el: '.purchase', title: 'Cada compra', text: 'Cuando la compres, márcala y escribe el precio real. Verás si te salió más barata o más cara.' },
    { el: '[aria-label="Nueva compra planeada"]', title: 'Nueva compra', text: 'Agrega algo que quieras comprar.' },
  ],
  '/reportes': [
    { title: 'Reportes', text: 'Cómo vas contra tu plan.' },
    { el: '.segmented', title: 'Mes o año', text: 'Cambia entre ver un mes o todo el año.' },
    { el: '.stats', title: 'Lo clave', text: 'Tu colchón real y lo gastado contra lo planeado.' },
    { el: '.legend', title: 'Gráfico', text: 'Una barra es lo proyectado y la otra lo real. Toca una barra para ver los montos.' },
  ],
  '/ajustes': [
    { el: '.theme-grid', title: 'Apariencia', text: 'Elige un tema o crea el tuyo.' },
    { el: '[data-tour="security"]', title: 'Seguridad', text: 'Elige cómo entrar: sin contraseña, PIN, patrón o huella/rostro. También puedes cambiar tu contraseña.' },
    { el: '[data-tour="reminders"]', title: 'Recordatorios', text: 'Activa avisos para anotar tus gastos, empezar el mes o recordar tus compras planeadas.' },
    { el: '[data-tour="data"]', title: 'Tus datos', text: 'Descárgalos en Excel o CSV cuando quieras, o elimina tu cuenta.' },
    { el: '[data-tour="legal"]', title: 'Términos y privacidad', text: 'Qué se guarda y cómo se protege. Tus datos no se comparten con nadie.' },
  ],
}

/** Ícono de cada paso, según su título */
const ICONS: Record<string, LucideIcon> = {
  'Bienvenida': Hand, 'El mes': CalendarDays, 'Colchón libre': PiggyBank, 'Ingresos y gastos': Scale,
  'Tus categorías': Tags, 'Registrar algo': Plus, 'Plan': ListChecks, 'Real': Wallet, 'Compras': ShoppingBag,
  'Reportes': BarChart3, 'Ajustes': Settings, '¿Dudas?': CircleHelp,
  'El plan': ListChecks, 'Mes': CalendarDays, 'Categorías': Tags, 'Rubros': LayoutList,
  'Tipo de cambio e impuesto': ArrowLeftRight, 'Copiar meses': CopyPlus,
  'Lo real': Wallet, 'Movimientos': Receipt, 'Agregar': Plus,
  'Compras planeadas': ShoppingBag, 'Resumen': Sparkles, 'Cada compra': Receipt, 'Nueva compra': Plus,
  'Mes o año': CalendarDays, 'Lo clave': Sparkles, 'Gráfico': ChartColumn,
  'Apariencia': Palette, 'Seguridad': Fingerprint, 'Recordatorios': Bell, 'Tus datos': Download,
  'Términos y privacidad': ShieldCheck,
}

/** Convierte un ícono de lucide en HTML para el título de driver.js */
const iconCache = new Map<LucideIcon, string>()
function iconHTML(Icon: LucideIcon) {
  const cached = iconCache.get(Icon)
  if (cached) return cached
  const el = document.createElement('div')
  const root = createRoot(el)
  flushSync(() => root.render(createElement(Icon, { size: 18, strokeWidth: 1.8 })))
  const html = el.innerHTML
  root.unmount()
  iconCache.set(Icon, html)
  return html
}

function titleHTML(title: string) {
  const Icon = ICONS[title]
  return Icon ? `<span class="tour-title"><span class="tour-icon">${iconHTML(Icon)}</span>${title}</span>` : title
}

const SEEN_KEY = 'mp.tour.seen'

export function hasTour(path: string) { return path in TOURS }

export function startTour(path: string, onDone?: () => void) {
  const steps: DriveStep[] = (TOURS[path] ?? [])
    .filter((s) => !s.el || document.querySelector(s.el))
    .map((s) => ({ element: s.el, popover: { title: titleHTML(s.title), description: s.text } }))
  if (!steps.length) return
  const d = driver({
    steps,
    showProgress: true,
    progressText: '{{current}} de {{total}}',
    nextBtnText: 'Siguiente',
    prevBtnText: 'Atrás',
    doneBtnText: 'Listo',
    popoverClass: 'mp-tour',
    stagePadding: 6,
    stageRadius: 14,
    smoothScroll: true,
    onDestroyed: () => onDone?.(),
  })
  d.drive()
}

/** Muestra la guía de inicio solo la primera vez en este celular. */
export function maybeFirstTour() {
  try {
    if (localStorage.getItem(SEEN_KEY)) return
    localStorage.setItem(SEEN_KEY, '1')
  } catch { return }
  setTimeout(() => startTour('/'), 600)
}
