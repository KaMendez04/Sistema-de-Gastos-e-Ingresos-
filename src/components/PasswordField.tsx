import { useState } from 'react'
import { Check, Eye, EyeOff, X } from 'lucide-react'
import { PASSWORD_MAX, PASSWORD_RULES } from '../lib/password'
import { Field } from './ui'

/** Campo de contraseña con botón para mostrarla u ocultarla. */
export function PasswordField({ label, value, onChange, autoComplete = 'new-password', placeholder, limit = true }: {
  label: string; value: string; onChange: (v: string) => void; autoComplete?: string; placeholder?: string; limit?: boolean
}) {
  const [show, setShow] = useState(false)
  return (
    <Field label={label}>
      <div className="password-wrap">
        <input type={show ? 'text' : 'password'} required value={value} placeholder={placeholder}
          maxLength={limit ? PASSWORD_MAX : undefined} autoComplete={autoComplete}
          onChange={(e) => onChange(e.target.value)} />
        <button type="button" className="eye-btn" aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          onClick={() => setShow((v) => !v)}>
          {show ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
    </Field>
  )
}

/** Lista de requisitos que se van marcando mientras se escribe. */
export function PasswordChecklist({ value, confirm }: { value: string; confirm?: string }) {
  const rules = [...PASSWORD_RULES]
  if (confirm !== undefined) rules.push({ id: 'match', label: 'Las dos contraseñas coinciden', test: () => !!value && value === confirm })
  return (
    <ul className="pw-rules" aria-live="polite">
      {rules.map((r) => {
        const ok = r.id === 'match' ? r.test('') : r.test(value)
        return (
          <li key={r.id} className={ok ? 'pass' : value ? 'fail' : ''}>
            {ok ? <Check size={14} /> : <X size={14} />} {r.label}
          </li>
        )
      })}
    </ul>
  )
}
