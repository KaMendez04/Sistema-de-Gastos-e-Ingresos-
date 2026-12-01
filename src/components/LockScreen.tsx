import { useState } from 'react'
import { Fingerprint } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { checkPattern, checkPin, clearLock, unlockWithDevice, type LockMode } from '../lib/lock'
import { CoinLogo } from './CoinLogo'
import { PatternPad, PinPad } from './LockPads'

const HINT: Record<Exclude<LockMode, 'off'>, string> = {
  device: 'Toca el botón y usa tu huella o tu rostro.',
  pin: 'Escribe tu PIN',
  pattern: 'Dibuja tu patrón',
}

export function LockScreen({ mode, onUnlock }: { mode: Exclude<LockMode, 'off'>; onUnlock: () => void }) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState(false)
  const [tries, setTries] = useState(0)
  const [busy, setBusy] = useState(false)

  function fail() {
    setError(true)
    setTries((t) => t + 1)
    setTimeout(() => { setError(false); setPin('') }, 450)
  }

  // La huella o el rostro se piden SOLO al tocar el botón (no automáticamente)
  async function tryDevice() {
    if (busy) return
    setBusy(true)
    const ok = await unlockWithDevice()
    setBusy(false)
    if (ok) onUnlock()
  }

  async function onPin(v: string) {
    setPin(v)
    setError(false)
    if (v.length >= 4 && (await checkPin(v))) return onUnlock()
    if (v.length === 6) fail()
  }

  async function onPattern(seq: number[]) {
    if (await checkPattern(seq)) onUnlock()
    else fail()
  }

  async function forgot() {
    if (!confirm('Se cerrará la sesión y se quitará el bloqueo de este celular. Tus datos no se borran. ¿Continuar?')) return
    clearLock()
    await supabase.auth.signOut({ scope: 'local' })
    onUnlock()
  }

  return (
    <div className="lock">
      <CoinLogo size={104} />
      <h1>Mi Presupuesto</h1>
      <p className={`small ${error ? 'neg-text' : 'muted'}`}>
        {error ? (mode === 'pattern' ? 'Patrón incorrecto' : 'PIN incorrecto') : HINT[mode]}
      </p>

      {mode === 'device' && (
        <button className="btn primary" onClick={tryDevice} disabled={busy}>
          <Fingerprint size={18} /> {busy ? 'Esperando…' : 'Desbloquear'}
        </button>
      )}
      {mode === 'pin' && <PinPad value={pin} onChange={onPin} error={error} />}
      {mode === 'pattern' && <PatternPad onComplete={onPattern} error={error} />}

      {(mode === 'device' || tries >= 3) && (
        <button className="link-btn" onClick={forgot}>
          {mode === 'device' ? 'Cerrar sesión' : `¿Olvidaste tu ${mode === 'pattern' ? 'patrón' : 'PIN'}? Cerrar sesión`}
        </button>
      )}
    </div>
  )
}
