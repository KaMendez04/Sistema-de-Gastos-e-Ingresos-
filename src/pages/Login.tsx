import { useState } from 'react'
import { supabase, isConfigured } from '../lib/supabase'
import { Field } from '../components/ui'

export default function Login() {
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [msg, setMsg] = useState<{ type: 'error' | 'ok'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    const { error } =
      mode === 'in'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password, options: { data: { display_name: name.trim() || undefined } } })
    setBusy(false)
    if (error) return setMsg({ type: 'error', text: traducir(error.message) })
    if (mode === 'up') setMsg({ type: 'ok', text: 'Cuenta creada. Si te pide confirmar el correo, revisa tu bandeja y luego inicia sesión.' })
  }

  return (
    <div className="login">
      <div className="login-brand">
        <img src="/logo.png" alt="Mi Presupuesto" className="brand-logo" />
        <h1>Mi Presupuesto</h1>
        <p className="muted">Tu dinero, en calma. Planea el mes, registra lo real y compara.</p>
      </div>

      {!isConfigured && (
        <p className="error">
          Falta configurar Supabase. Copia <code>.env.example</code> a <code>.env</code> y agrega tu URL y llave pública.
        </p>
      )}

      <form className="card form" onSubmit={submit}>
        {mode === 'up' && (
          <Field label="¿Cómo te llamamos?">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tu nombre" />
          </Field>
        )}
        <Field label="Correo">
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </Field>
        <Field label="Contraseña">
          <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === 'in' ? 'current-password' : 'new-password'} />
        </Field>
        {msg && <p className={msg.type === 'error' ? 'error' : 'ok'}>{msg.text}</p>}
        <button className="btn primary" disabled={busy}>{busy ? 'Un momento…' : mode === 'in' ? 'Entrar' : 'Crear cuenta'}</button>
        <button type="button" className="btn ghost" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setMsg(null) }}>
          {mode === 'in' ? '¿Primera vez? Crea tu cuenta' : 'Ya tengo cuenta'}
        </button>
      </form>
    </div>
  )
}

function traducir(m: string) {
  if (/invalid login/i.test(m)) return 'Correo o contraseña incorrectos.'
  if (/already registered/i.test(m)) return 'Ese correo ya tiene cuenta.'
  if (/email not confirmed/i.test(m)) return 'Confirma tu correo antes de entrar.'
  return m
}
