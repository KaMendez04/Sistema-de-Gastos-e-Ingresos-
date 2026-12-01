import { useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import { useApp } from '../state/AppState'
import { THEMES } from '../lib/themes'
import type { ThemeName } from '../lib/types'
import { CoinLogo } from '../components/CoinLogo'
import { LockChooser } from '../components/LockChooser'

const key = (userId: string) => `mp.setup.${userId}`

/** ¿Ya se hizo la configuración inicial en este celular para esta cuenta? */
export function setupDone(userId: string) {
  try { return localStorage.getItem(key(userId)) === '1' } catch { return true }
}

/**
 * Lo primero que se ve después de iniciar sesión (una vez por celular):
 *  1. Elegir el estilo de colores
 *  2. Elegir cómo entrar a la app cada vez que se abra
 */
export default function Setup({ onDone }: { onDone: () => void }) {
  const { session, theme, setTheme, profile } = useApp()
  const [step, setStep] = useState<1 | 2>(1)
  const presets = Object.keys(THEMES) as Exclude<ThemeName, 'custom'>[]

  function finish() {
    try { localStorage.setItem(key(session!.user.id), '1') } catch { /* sin almacenamiento */ }
    onDone()
  }

  return (
    <div className="setup">
      <div className="setup-head">
        <CoinLogo size={92} />
        <p className="eyebrow">Paso {step} de 2</p>
        <h1>{step === 1 ? 'Elige tu estilo' : '¿Cómo quieres entrar?'}</h1>
        <p className="muted small">
          {step === 1
            ? `${profile?.display_name ? `Hola, ${profile.display_name}. ` : ''}Escoge los colores de tu app. Puedes cambiarlos cuando quieras en Ajustes.`
            : 'Esto se te pedirá cada vez que abras la app en este celular.'}
        </p>
      </div>

      {step === 1 ? (
        <div className="theme-grid setup-themes">
          {presets.map((id) => {
            const t = THEMES[id]
            return (
              <button key={id} type="button" className={`theme-swatch ${theme === id ? 'active' : ''}`}
                onClick={() => setTheme(id)}
                style={{ background: t.bg, color: t.text, borderColor: theme === id ? t.accent : t.border }}>
                <span className="swatch-dots">
                  <i style={{ background: t.surface, borderColor: t.border }} />
                  <i style={{ background: t.accent }} />
                  <i style={{ background: t.accentSoft }} />
                </span>
                <span className="small">{t.label}</span>
              </button>
            )
          })}
        </div>
      ) : (
        <LockChooser />
      )}

      <div className="setup-actions">
        {step === 2 && (
          <button type="button" className="btn ghost" onClick={() => setStep(1)}><ChevronLeft size={16} /> Atrás</button>
        )}
        <button type="button" className="btn primary grow" onClick={() => (step === 1 ? setStep(2) : finish())}>
          {step === 1 ? 'Siguiente' : 'Empezar'}
        </button>
      </div>
    </div>
  )
}
