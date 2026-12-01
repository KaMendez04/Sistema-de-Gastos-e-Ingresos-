import { useEffect, useState } from 'react'
import { CircleCheck, KeyRound, TriangleAlert } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { isStrongPassword } from '../lib/password'
import { PasswordChecklist, PasswordField } from '../components/PasswordField'
import { traducir } from './Login'
import { CoinLogo } from '../components/CoinLogo'

/**
 * Lee los datos que trae el enlace del correo. Soporta:
 *  - Plantilla propia:   …/#/restablecer?token_hash=XXX&type=recovery   (recomendado)
 *  - Por si el enlace cae en la raíz:  …/?token_hash=XXX&type=recovery
 *  - Plantilla por defecto de Supabase: …#access_token=…&refresh_token=…&type=recovery
 */
export function readRecoveryLink() {
  const hash = window.location.hash
  const hashQuery = hash.includes('?') ? hash.slice(hash.indexOf('?') + 1) : ''
  const q = new URLSearchParams(hashQuery || window.location.search)
  const tokenHash = q.get('token_hash') ?? new URLSearchParams(window.location.search).get('token_hash')
  const frag = new URLSearchParams(hash.slice(hash.lastIndexOf('#') + 1))
  const access = frag.get('access_token')
  const refresh = frag.get('refresh_token')
  const errorDesc = q.get('error_description') ?? frag.get('error_description')
  return {
    tokenHash,
    tokens: access && refresh && frag.get('type') === 'recovery' ? { access_token: access, refresh_token: refresh } : null,
    error: errorDesc,
  }
}

export function isRecoveryUrl() {
  const { tokenHash, tokens, error } = readRecoveryLink()
  return window.location.hash.startsWith('#/restablecer') || !!tokenHash || !!tokens || (!!error && /recovery|expired/i.test(error))
}

type Stage = 'checking' | 'form' | 'invalid' | 'done'

export default function ResetPassword({ onFinish }: { onFinish: () => void }) {
  const [stage, setStage] = useState<Stage>('checking')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  // 1. Validar el enlace y abrir una sesión temporal de recuperación
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const { tokenHash, tokens, error } = readRecoveryLink()
      let ok = false
      if (tokenHash) {
        const r = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' })
        ok = !r.error
        if (r.error) setErr(traducir(r.error.status ?? 0, r.error.message, 'update'))
      } else if (tokens) {
        const r = await supabase.auth.setSession(tokens)
        ok = !r.error
      } else if (!error) {
        // Sin token pero con sesión de recuperación ya abierta (por ejemplo, al recargar)
        ok = !!(await supabase.auth.getSession()).data.session
      }
      // Limpia la dirección para que el token no quede a la vista ni en el historial
      window.history.replaceState(null, '', window.location.pathname + '#/restablecer')
      if (!cancelled) setStage(ok ? 'form' : 'invalid')
    })()
    return () => { cancelled = true }
  }, [])

  // 2. Guardar la contraseña nueva
  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!isStrongPassword(password)) return setErr('La contraseña todavía no cumple todos los requisitos.')
    if (password !== confirm) return setErr('Las contraseñas no coinciden.')
    setBusy(true)
    setErr(null)
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) return setErr(traducir(error.status ?? 0, error.message, 'update'))
    // Se cierra la sesión de recuperación en todos los dispositivos para entrar con la contraseña nueva
    await supabase.auth.signOut({ scope: 'global' })
    setStage('done')
  }

  function finish() {
    window.history.replaceState(null, '', window.location.pathname + '#/')
    onFinish()
  }

  return (
    <div className="login">
      <div className="login-brand">
        <CoinLogo size={96} />
        <h1>Mi Presupuesto</h1>
      </div>

      {stage === 'checking' && <div className="card form center"><p className="muted">Revisando el enlace…</p></div>}

      {stage === 'invalid' && (
        <div className="card form center">
          <span className="soft-icon big danger"><TriangleAlert size={26} /></span>
          <h2 className="card-title">El enlace no es válido</h2>
          <p className="small">{err ?? 'Puede que ya haya vencido o que ya se haya usado. Pide uno nuevo desde “Olvidé mi contraseña”.'}</p>
          <button className="btn primary" onClick={finish}>Ir a iniciar sesión</button>
        </div>
      )}

      {stage === 'form' && (
        <form className="card form" onSubmit={save}>
          <span className="soft-icon big"><KeyRound size={24} /></span>
          <h2 className="card-title">Crea tu contraseña nueva</h2>
          <PasswordField label="Contraseña nueva" value={password} placeholder="8 a 30 caracteres"
            onChange={(v) => { setPassword(v); setErr(null) }} />
          <PasswordField label="Confirmar contraseña" value={confirm} placeholder="Repite la contraseña"
            onChange={(v) => { setConfirm(v); setErr(null) }} />
          <PasswordChecklist value={password} confirm={confirm} />
          {err && <p className="error">{err}</p>}
          <button className="btn primary" disabled={busy || !isStrongPassword(password) || password !== confirm}>
            {busy ? 'Guardando…' : 'Cambiar contraseña'}
          </button>
        </form>
      )}

      {stage === 'done' && (
        <div className="card form center">
          <span className="soft-icon big ok-icon"><CircleCheck size={26} /></span>
          <h2 className="card-title">¡Listo! Contraseña cambiada</h2>
          <p className="small">Ya puedes entrar con tu contraseña nueva, aquí o en la app del celular.</p>
          <button className="btn primary" onClick={finish}>Iniciar sesión</button>
        </div>
      )}
    </div>
  )
}
