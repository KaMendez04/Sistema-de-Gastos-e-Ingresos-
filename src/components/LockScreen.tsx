import { useCallback, useEffect, useState } from 'react'
import { Delete, Fingerprint } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { checkPin, clearLock, unlockWithDevice, type LockMode } from '../lib/lock'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del']

export function LockScreen({ mode, onUnlock }: { mode: Exclude<LockMode, 'off'>; onUnlock: () => void }) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState(false)
  const [tries, setTries] = useState(0)

  const tryDevice = useCallback(async () => {
    if (await unlockWithDevice()) onUnlock()
  }, [onUnlock])

  // El bloqueo del celular se pide solo al abrir
  useEffect(() => { if (mode === 'device') tryDevice() }, [mode, tryDevice])

  async function press(k: string) {
    if (k === 'del') { setPin((p) => p.slice(0, -1)); setError(false); return }
    if (!k || pin.length >= 6) return
    const next = pin + k
    setPin(next)
    setError(false)
    if (next.length >= 4 && (await checkPin(next))) return onUnlock()
    if (next.length === 6) {
      setError(true)
      setTries((t) => t + 1)
      setTimeout(() => setPin(''), 350)
    }
  }

  async function forgot() {
    if (!confirm('Se cerrará la sesión y se quitará el bloqueo de este celular. Tus datos no se borran. ¿Continuar?')) return
    clearLock()
    await supabase.auth.signOut({ scope: 'local' })
    onUnlock()
  }

  return (
    <div className="lock">
      <img src="/logo.png" alt="" className="brand-logo" />
      <h1>Mi Presupuesto</h1>

      {mode === 'device' ? (
        <>
          <p className="muted small">Está bloqueada para cuidar tus datos.</p>
          <button className="btn primary" onClick={tryDevice}><Fingerprint size={18} /> Desbloquear</button>
        </>
      ) : (
        <>
          <p className={`small ${error ? 'neg-text' : 'muted'}`}>{error ? 'PIN incorrecto' : 'Escribe tu PIN'}</p>
          <div className={`pin-dots ${error ? 'shake' : ''}`} aria-live="polite">
            {Array.from({ length: Math.max(4, pin.length) }).map((_, i) => <i key={i} className={i < pin.length ? 'on' : ''} />)}
          </div>
          <div className="keypad">
            {KEYS.map((k, i) => k === '' ? <span key={i} /> : (
              <button key={i} type="button" className="key" onClick={() => press(k)} aria-label={k === 'del' ? 'Borrar' : k}>
                {k === 'del' ? <Delete size={20} /> : k}
              </button>
            ))}
          </div>
        </>
      )}

      {(mode === 'device' || tries >= 3) && (
        <button className="link-btn" onClick={forgot}>
          {mode === 'pin' ? '¿Olvidaste tu PIN? Cerrar sesión' : 'Cerrar sesión'}
        </button>
      )}
    </div>
  )
}
