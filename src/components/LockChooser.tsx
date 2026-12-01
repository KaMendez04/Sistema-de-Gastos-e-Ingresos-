import { useEffect, useState } from 'react'
import { Check, Fingerprint, Grid3x3, KeyRound, LockOpen, type LucideIcon } from 'lucide-react'
import { Capacitor } from '@capacitor/core'
import {
  deviceLockInfo, getLockMode, setDeviceLock, setLockOff, setPatternLock, setPinLock, unlockWithDevice, type LockMode,
} from '../lib/lock'
import { PatternPad, PinPad } from './LockPads'
import { Sheet } from './ui'

type Option = { value: LockMode; icon: LucideIcon; title: string; text: string }

/** Lista de opciones para elegir cómo se entra a la app en este celular. */
export function LockChooser({ onChange }: { onChange?: (m: LockMode) => void }) {
  const native = Capacitor.isNativePlatform()
  const [mode, setMode] = useState<LockMode>(getLockMode)
  const [device, setDevice] = useState({ available: false, biometry: false })
  const [creating, setCreating] = useState<'pin' | 'pattern' | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => { deviceLockInfo().then(setDevice) }, [])

  const options: Option[] = [
    { value: 'off', icon: LockOpen, title: 'Sin contraseña', text: 'Entras directo al abrir la app.' },
    { value: 'pin', icon: KeyRound, title: 'PIN', text: 'Un código de 4 a 6 números.' },
    { value: 'pattern', icon: Grid3x3, title: 'Patrón', text: 'Unes puntos con el dedo.' },
    ...(native ? [{
      value: 'device' as LockMode, icon: Fingerprint, title: 'Huella o rostro',
      text: device.available ? 'Lo que tengas configurado en tu celular. Si falla, puedes usar el PIN o patrón del celular.' : 'Primero configura huella, rostro o bloqueo de pantalla en tu celular.',
    }] : []),
  ]

  function done(m: LockMode) {
    setMode(m)
    setCreating(null)
    onChange?.(m)
  }

  async function choose(next: LockMode) {
    setMsg(null)
    if (next === 'off') { setLockOff(); return done('off') }
    if (next === 'pin' || next === 'pattern') return setCreating(next)
    if (!device.available) return setMsg('Tu celular no tiene huella, rostro, PIN ni patrón configurado. Actívalo en los ajustes del teléfono.')
    // Se pide una vez para confirmar que funciona
    if (await unlockWithDevice()) { setDeviceLock(); done('device') }
  }

  return (
    <div className="choices" role="radiogroup">
      {options.map((o) => {
        const on = mode === o.value
        const disabled = o.value === 'device' && !device.available
        return (
          <button key={o.value} type="button" role="radio" aria-checked={on} disabled={disabled}
            className={`choice ${on ? 'on' : ''}`} onClick={() => choose(o.value)}>
            <span className="soft-icon"><o.icon size={18} /></span>
            <span className="grow left">
              <span className="choice-title">{o.title}</span>
              <span className="muted tiny">{o.text}</span>
            </span>
            <span className="radio">{on && <Check size={14} strokeWidth={3} />}</span>
          </button>
        )
      })}
      {(mode === 'pin' || mode === 'pattern') && (
        <button type="button" className="link-btn" onClick={() => setCreating(mode)}>
          Cambiar {mode === 'pin' ? 'PIN' : 'patrón'}
        </button>
      )}
      {msg && <p className="error">{msg}</p>}
      <SecretSheet kind={creating} onClose={() => setCreating(null)} onSaved={done} />
    </div>
  )
}

/** Crear PIN o patrón: se escribe/dibuja dos veces para confirmar. */
function SecretSheet({ kind, onClose, onSaved }: { kind: 'pin' | 'pattern' | null; onClose: () => void; onSaved: (m: LockMode) => void }) {
  const [first, setFirst] = useState<string | null>(null)
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)
  useEffect(() => { setFirst(null); setPin(''); setError(null) }, [kind])

  async function submit(value: string) {
    if (!kind) return
    if (first === null) { setFirst(value); setPin(''); setError(null); return }
    if (value !== first) {
      setError(kind === 'pin' ? 'Los PIN no coinciden. Empieza de nuevo.' : 'Los patrones no coinciden. Empieza de nuevo.')
      setFirst(null); setPin('')
      return
    }
    if (kind === 'pin') await setPinLock(value)
    else await setPatternLock(value.split('-').map(Number))
    onSaved(kind)
  }

  function onPattern(seq: number[]) {
    if (seq.length < 4) return setError('Une al menos 4 puntos.')
    submit(seq.join('-'))
  }

  const step = first === null ? 'Crea' : 'Confirma'
  return (
    <Sheet open={!!kind} onClose={onClose} title={kind === 'pattern' ? 'Patrón' : 'PIN'}>
      <div className="secret">
        <p className={`small ${error ? 'neg-text' : 'muted'}`}>
          {error ?? (kind === 'pattern' ? `${step} tu patrón uniendo al menos 4 puntos` : `${step} tu PIN de 4 a 6 números`)}
        </p>
        {kind === 'pin' && <PinPad value={pin} onChange={(v) => { setPin(v); setError(null) }} onSubmit={submit} error={!!error} />}
        {kind === 'pattern' && <PatternPad key={first ?? 'first'} onComplete={onPattern} error={!!error} />}
        <p className="muted tiny">Se guarda cifrado y solo en este celular. Si lo olvidas, cierras sesión y entras con tu correo.</p>
      </div>
    </Sheet>
  )
}
