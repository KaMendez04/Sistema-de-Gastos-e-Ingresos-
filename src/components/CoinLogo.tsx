import { useId } from 'react'

/**
 * Logo de moneda. Toma sus colores del tema activo (variables --coin-*),
 * así que cambia sola al cambiar de estilo. Se usa al entrar a la app:
 * inicio de sesión, bloqueo, configuración inicial y pantalla de carga.
 */
export function CoinLogo({ size = 96, className = '' }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, '')
  const face = `face-${id}`
  const rim = `rim-${id}`
  const sheen = `sheen-${id}`
  const stop = (offset: string, color: string, opacity = 1) => (
    <stop offset={offset} style={{ stopColor: color, stopOpacity: opacity }} />
  )

  return (
    <svg className={`coin ${className}`} width={size} height={size} viewBox="0 0 120 120" role="img" aria-label="Mi Presupuesto">
      <defs>
        <linearGradient id={face} x1="0.15" y1="0.1" x2="0.85" y2="0.95">
          {stop('0', 'var(--coin-hi)')}
          {stop('0.55', 'var(--coin-mid)')}
          {stop('1', 'var(--coin-lo)')}
        </linearGradient>
        <linearGradient id={rim} x1="0.85" y1="0.95" x2="0.15" y2="0.1">
          {stop('0', 'var(--coin-hi)')}
          {stop('0.5', 'var(--coin-mid)')}
          {stop('1', 'var(--coin-lo)')}
        </linearGradient>
        <radialGradient id={sheen} cx="0.32" cy="0.28" r="0.6">
          {stop('0', '#ffffff', 0.55)}
          {stop('1', '#ffffff', 0)}
        </radialGradient>
      </defs>

      {/* Sombra suave */}
      <ellipse cx="60" cy="112" rx="38" ry="5" style={{ fill: 'var(--coin-lo)', opacity: 0.18 }} />

      {/* Canto con estrías */}
      <circle cx="60" cy="58" r="53" style={{ fill: 'var(--coin-lo)' }} />
      <circle cx="60" cy="58" r="51.5" fill="none" strokeWidth="3" strokeDasharray="1.3 1.7" style={{ stroke: 'var(--coin-hi)', opacity: 0.55 }} />

      {/* Borde y cara */}
      <circle cx="60" cy="58" r="48" fill={`url(#${rim})`} />
      <circle cx="60" cy="58" r="41" fill={`url(#${face})`} />
      <circle cx="60" cy="58" r="41" fill="none" strokeWidth="1.2" style={{ stroke: 'var(--coin-hi)', opacity: 0.8 }} />
      <circle cx="60" cy="58" r="41" fill={`url(#${sheen})`} />

      {/* Signo de dólar en relieve */}
      <g fontFamily="'Fraunces', Georgia, serif" fontSize="52" fontWeight="500" textAnchor="middle">
        <text x="61.2" y="77.5" style={{ fill: 'var(--coin-lo)', opacity: 0.45 }}>$</text>
        <text x="60" y="76" strokeWidth="1.1" style={{ fill: 'var(--coin-hi)', stroke: 'var(--coin-lo)' }}>$</text>
      </g>
    </svg>
  )
}
