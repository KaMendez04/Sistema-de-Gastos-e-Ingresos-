import type { CustomTheme, ThemeName } from './types'

/**
 * Temas de la app. Cada tema es un conjunto de "tokens" de color
 * que se aplican como variables CSS en <html>.
 *
 * 👉 Para cambiar las paletas 1 y 2, edita solo los valores de
 *    `palette1` (Natural) y `palette2` (Rústico) aquí abajo.
 */
export interface ThemeTokens {
  label: string
  dark: boolean
  bg: string
  surface: string
  surface2: string
  text: string
  muted: string
  border: string
  accent: string
  accentSoft: string
  accentText: string // texto sobre el acento
  positive: string
  positiveSoft: string
  negative: string
  negativeSoft: string
  // Colores de gráficos (validados para daltonismo y contraste)
  chartPlan: string
  chartReal: string
}

export const THEMES: Record<Exclude<ThemeName, 'custom'>, ThemeTokens> = {
  light: {
    label: 'Claro',
    dark: false,
    bg: '#FBF8F6',
    surface: '#FFFFFF',
    surface2: '#F5EFEC',
    text: '#2D2629',
    muted: '#8C8084',
    border: '#EEE5E2',
    accent: '#C4848F',
    accentSoft: '#F7E9EB',
    accentText: '#FFFFFF',
    positive: '#5E9C80',
    positiveSoft: '#E5F2EB',
    negative: '#C0646F',
    negativeSoft: '#F8E4E6',
    chartPlan: '#5E6BD6',
    chartReal: '#D6667F',
  },
  dark: {
    label: 'Oscuro',
    dark: true,
    bg: '#151214',
    surface: '#1F1B1D',
    surface2: '#292427',
    text: '#F2EBED',
    muted: '#A1979A',
    border: '#332C2F',
    accent: '#E3A8B3',
    accentSoft: '#3A2A2F',
    accentText: '#231A1D',
    positive: '#86C4A6',
    positiveSoft: '#1F3329',
    negative: '#EE95A0',
    negativeSoft: '#3D2328',
    chartPlan: '#7C88E8',
    chartReal: '#CC6680',
  },
  // Paleta 1 · "Natural": neutros cálidos (marfil, lino, greige, taupe y café rosado)
  palette1: {
    label: 'Natural',
    dark: false,
    bg: '#F3F0EA',
    surface: '#FBFAF7',
    surface2: '#ECE7DE',
    text: '#2E2A25',
    muted: '#7A6F62',
    border: '#E3DDD2',
    accent: '#8C6F60',
    accentSoft: '#EADFD7',
    accentText: '#FFFFFF',
    positive: '#587657',
    positiveSoft: '#E4EADF',
    negative: '#9C5246',
    negativeSoft: '#F3E1DC',
    chartPlan: '#5A70B8',
    chartReal: '#B5654F',
  },
  // Paleta 2 · "Rústico": blancos y beige con azul empolvado y pizarra oscura
  palette2: {
    label: 'Rústico',
    dark: false,
    bg: '#F2F1ED',
    surface: '#FFFFFF',
    surface2: '#E9E6DF',
    text: '#222324',
    muted: '#6E706B',
    border: '#E0DDD5',
    accent: '#34444A',
    accentSoft: '#DCE6E9',
    accentText: '#FFFFFF',
    positive: '#47705A',
    positiveSoft: '#DFE9E2',
    negative: '#9A4F44',
    negativeSoft: '#F2DEDA',
    chartPlan: '#2F86B0',
    chartReal: '#B86A4C',
  },
}


export const DEFAULT_CUSTOM: CustomTheme = { bg: '#FBF8F6', surface: '#FFFFFF', text: '#2D2629', accent: '#C4848F', dark: false }

/** Mezcla dos colores hex (t = 0 → a, t = 1 → b) */
function mix(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1, 7), 16)
  const pb = parseInt(b.slice(1, 7), 16)
  const ch = (p: number, s: number) => (p >> s) & 255
  const c = (s: number) => Math.round(ch(pa, s) + (ch(pb, s) - ch(pa, s)) * t)
  return '#' + ((1 << 24) | (c(16) << 16) | (c(8) << 8) | c(0)).toString(16).slice(1)
}

function luminance(hex: string) {
  const p = parseInt(hex.slice(1, 7), 16)
  const lin = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
  return 0.2126 * lin((p >> 16) & 255) + 0.7152 * lin((p >> 8) & 255) + 0.0722 * lin(p & 255)
}

/** Construye un tema completo a partir de 4 colores elegidos por la persona. */
export function buildCustom(c: CustomTheme): ThemeTokens {
  const base = c.dark ? THEMES.dark : THEMES.light
  return {
    ...base,
    label: 'Personalizado',
    dark: c.dark,
    bg: c.bg,
    surface: c.surface,
    surface2: mix(c.surface, c.text, 0.05),
    text: c.text,
    muted: mix(c.text, c.bg, 0.45),
    border: mix(c.surface, c.text, 0.09),
    accent: c.accent,
    accentSoft: mix(c.surface, c.accent, c.dark ? 0.22 : 0.14),
    accentText: luminance(c.accent) > 0.45 ? '#231A1D' : '#FFFFFF',
  }
}

export function resolveTheme(name: ThemeName, custom: CustomTheme | null): ThemeTokens {
  if (name === 'custom') return buildCustom(custom ?? DEFAULT_CUSTOM)
  return THEMES[name] ?? THEMES.light
}

export function applyTheme(t: ThemeTokens) {
  const r = document.documentElement
  const vars: Record<string, string> = {
    '--bg': t.bg, '--surface': t.surface, '--surface-2': t.surface2, '--text': t.text,
    '--muted': t.muted, '--border': t.border, '--accent': t.accent, '--accent-soft': t.accentSoft,
    '--accent-text': t.accentText, '--positive': t.positive, '--positive-soft': t.positiveSoft,
    '--negative': t.negative, '--negative-soft': t.negativeSoft,
    '--chart-plan': t.chartPlan, '--chart-real': t.chartReal,
  }
  for (const [k, v] of Object.entries(vars)) r.style.setProperty(k, v)
  r.style.colorScheme = t.dark ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.bg)
}

/** Colores sugeridos para categorías (pastel, legibles en claro y oscuro) */
export const CATEGORY_COLORS = ['#E8B4BC', '#F2C6A8', '#F0DCA0', '#B5D8C3', '#A8D5D8', '#B4C8E8', '#C9B8E8', '#D6C5E8', '#E0C3D6', '#CFC6BE',
  // tonos de las paletas Natural y Rústico
  '#D8CCC6', '#DDD3C1', '#B7A68C', '#B2AC9C', '#A38677', '#9FB6BF', '#A69F92', '#5E5F5D']
