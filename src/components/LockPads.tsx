import { useRef, useState } from 'react'
import { Check, Delete } from 'lucide-react'

// ---------- Teclado de PIN ----------
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'ok', '0', 'del']

/** Puntos + teclado numérico. Controlado: el padre guarda el valor. */
export function PinPad({ value, onChange, onSubmit, error, max = 6 }: {
  value: string; onChange: (v: string) => void; onSubmit?: (v: string) => void; error?: boolean; max?: number
}) {
  function press(k: string) {
    if (k === 'del') return onChange(value.slice(0, -1))
    if (k === 'ok') { if (value.length >= 4) onSubmit?.(value); return }
    if (value.length < max) onChange(value + k)
  }
  return (
    <div className="pad">
      <div className={`pin-dots ${error ? 'shake' : ''}`} aria-live="polite">
        {Array.from({ length: Math.max(4, value.length) }).map((_, i) => <i key={i} className={i < value.length ? 'on' : ''} />)}
      </div>
      <div className="keypad">
        {KEYS.map((k) => {
          if (k === 'ok') {
            return onSubmit
              ? <button key={k} type="button" className="key soft" disabled={value.length < 4} aria-label="Listo" onClick={() => press(k)}><Check size={22} /></button>
              : <span key={k} />
          }
          return (
            <button key={k} type="button" className="key" onClick={() => press(k)} aria-label={k === 'del' ? 'Borrar' : k}>
              {k === 'del' ? <Delete size={20} /> : k}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ---------- Patrón (unir puntos) ----------
const SIZE = 240
const POINTS = Array.from({ length: 9 }, (_, i) => ({ x: 40 + (i % 3) * 80, y: 40 + Math.floor(i / 3) * 80 }))
const HIT = 30

/** Cuadrícula de 3×3 para dibujar un patrón. Llama onComplete al soltar. */
export function PatternPad({ onComplete, error }: { onComplete: (seq: number[]) => void; error?: boolean }) {
  const svg = useRef<SVGSVGElement>(null)
  const [seq, setSeq] = useState<number[]>([])
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null)
  const drawing = useRef(false)

  function toLocal(e: React.PointerEvent) {
    const r = svg.current!.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * SIZE, y: ((e.clientY - r.top) / r.height) * SIZE }
  }
  function hitTest(p: { x: number; y: number }, current: number[]) {
    const i = POINTS.findIndex((pt) => Math.hypot(pt.x - p.x, pt.y - p.y) < HIT)
    if (i < 0 || current.includes(i)) return current
    // Si salta un punto en línea recta, se agrega el del medio (como en Android)
    const last = current[current.length - 1]
    if (last !== undefined) {
      const mid = POINTS.findIndex((pt) => pt.x === (POINTS[last].x + POINTS[i].x) / 2 && pt.y === (POINTS[last].y + POINTS[i].y) / 2)
      if (mid >= 0 && !current.includes(mid)) return [...current, mid, i]
    }
    return [...current, i]
  }

  function down(e: React.PointerEvent) {
    drawing.current = true
    ;(e.target as Element).setPointerCapture?.(e.pointerId)
    const p = toLocal(e)
    setSeq(hitTest(p, []))
    setCursor(p)
  }
  function move(e: React.PointerEvent) {
    if (!drawing.current) return
    const p = toLocal(e)
    setCursor(p)
    setSeq((s) => hitTest(p, s))
  }
  function up() {
    if (!drawing.current) return
    drawing.current = false
    setCursor(null)
    const done = seq
    setTimeout(() => setSeq([]), 250)
    if (done.length) onComplete(done)
  }

  const path = seq.map((i) => `${POINTS[i].x},${POINTS[i].y}`).join(' ')
  const last = seq.length ? POINTS[seq[seq.length - 1]] : null

  return (
    <svg ref={svg} className={`pattern ${error ? 'shake error' : ''}`} viewBox={`0 0 ${SIZE} ${SIZE}`}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} role="img" aria-label="Dibuja tu patrón">
      {seq.length > 1 && <polyline points={path} className="pattern-line" />}
      {last && cursor && <line x1={last.x} y1={last.y} x2={cursor.x} y2={cursor.y} className="pattern-line live" />}
      {POINTS.map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r="22" className={`pattern-ring ${seq.includes(i) ? 'on' : ''}`} />
          <circle cx={p.x} cy={p.y} r="7" className={`pattern-dot ${seq.includes(i) ? 'on' : ''}`} />
        </g>
      ))}
    </svg>
  )
}
