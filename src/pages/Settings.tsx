import { useEffect, useState } from 'react'
import { Archive, ChevronLeft, LogOut, Plus } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../state/AppState'
import { supabase } from '../lib/supabase'
import { archiveCategory, saveCategory, updateProfile } from '../lib/api'
import { CURRENCY_OPTIONS } from '../lib/format'
import { CATEGORY_COLORS, DEFAULT_CUSTOM, THEMES, buildCustom } from '../lib/themes'
import type { Category, CategoryKind, CustomTheme, Direction, ThemeName } from '../lib/types'
import { Card, CatIcon, Field, ICONS, PageHeader, Segmented, Select, Sheet } from '../components/ui'

export default function Settings() {
  const { profile, categories, reload } = useApp()
  const navigate = useNavigate()
  const [editing, setEditing] = useState<Category | null | 'new'>(null)
  if (!profile) return null

  return (
    <div className="page">
      <PageHeader
        title="Ajustes"
        right={
          <button className="icon-btn" aria-label="Volver al inicio" onClick={() => navigate('/')}>
            <ChevronLeft size={20} />
          </button>
        }
      />

      <ThemePicker />

      <ProfileCard key={profile.id} />

      <section>
        <div className="section-head">
          <h2 className="section-title grow">Categorías</h2>
          <button className="icon-btn accent" aria-label="Nueva categoría" onClick={() => setEditing('new')}><Plus size={18} /></button>
        </div>
        <Card className="plan-list">
          {categories.filter((c) => !c.archived).map((c) => (
            <button key={c.id} className="plan-row plain" onClick={() => setEditing(c)}>
              <CatIcon icon={c.icon} color={c.color} size={32} />
              <div className="grow left">
                <p>{c.name}</p>
              </div>
            </button>
          ))}
        </Card>
      </section>

      <button className="btn ghost danger" onClick={() => supabase.auth.signOut()}><LogOut size={16} /> Cerrar sesión</button>

      <CategoryForm open={editing !== null} editing={editing === 'new' ? null : editing}
        onClose={() => setEditing(null)} onSaved={reload} count={categories.length} />
    </div>
  )
}

function ThemePicker() {
  const { theme, customTheme, setTheme } = useApp()
  const [custom, setCustom] = useState<CustomTheme>(customTheme ?? DEFAULT_CUSTOM)
  const options: { id: ThemeName; tokens: ReturnType<typeof buildCustom> }[] = [
    ...(Object.keys(THEMES) as Exclude<ThemeName, 'custom'>[]).map((id) => ({ id, tokens: THEMES[id] })),
    { id: 'custom', tokens: buildCustom(custom) },
  ]

  const updateCustom = (patch: Partial<CustomTheme>) => {
    const next = { ...custom, ...patch }
    setCustom(next)
    setTheme('custom', next)
  }

  return (
    <section>
      <h2 className="section-title">Apariencia</h2>
      <div className="theme-grid">
        {options.map((o) => (
          <button key={o.id} className={`theme-swatch ${theme === o.id ? 'active' : ''}`}
            onClick={() => setTheme(o.id, o.id === 'custom' ? custom : undefined)}
            style={{ background: o.tokens.bg, color: o.tokens.text, borderColor: theme === o.id ? o.tokens.accent : o.tokens.border }}>
            <span className="swatch-dots">
              <i style={{ background: o.tokens.surface, borderColor: o.tokens.border }} />
              <i style={{ background: o.tokens.accent }} />
              <i style={{ background: o.tokens.accentSoft }} />
            </span>
            <span className="small">{o.tokens.label}</span>
          </button>
        ))}
      </div>

      {theme === 'custom' && (
        <Card className="custom-theme">
          <div className="color-grid">
            <ColorInput label="Fondo" value={custom.bg} onChange={(bg) => updateCustom({ bg })} />
            <ColorInput label="Tarjetas" value={custom.surface} onChange={(surface) => updateCustom({ surface })} />
            <ColorInput label="Texto" value={custom.text} onChange={(text) => updateCustom({ text })} />
            <ColorInput label="Acento" value={custom.accent} onChange={(accent) => updateCustom({ accent })} />
          </div>
          <label className="check">
            <input type="checkbox" checked={custom.dark} onChange={(e) => updateCustom({ dark: e.target.checked })} />
            <span>Es un tema oscuro</span>
          </label>
        </Card>
      )}
    </section>
  )
}

function ColorInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="color-input">
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} />
      <span className="small">{label}</span>
    </label>
  )
}

function ProfileCard() {
  const { profile, reload } = useApp()
  const [name, setName] = useState(profile?.display_name ?? '')
  const [base, setBase] = useState(profile?.base_currency ?? 'CRC')
  const [second, setSecond] = useState(profile?.secondary_currency ?? 'USD')
  const [rate, setRate] = useState(String(profile?.default_exchange_rate ?? 1))
  const [tax, setTax] = useState(String(profile?.default_tax_rate ?? 0))
  const [saved, setSaved] = useState(false)
  if (!profile) return null

  async function save(e: React.FormEvent) {
    e.preventDefault()
    await updateProfile(profile!.id, {
      display_name: name.trim() || null, base_currency: base.toUpperCase(), secondary_currency: second.toUpperCase(),
      default_exchange_rate: Number(rate) || 1, default_tax_rate: Number(tax) || 0,
    })
    await reload()
    setSaved(true)
    setTimeout(() => setSaved(false), 1800)
  }

  return (
    <section>
      <h2 className="section-title">Tu perfil</h2>
      <Card>
        <form className="form" onSubmit={save}>
          <Field label="Nombre"><input value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <div className="row-2">
            <Field label="Moneda principal">
              <Select value={base} onChange={setBase} options={CURRENCY_OPTIONS} />
            </Field>
            <Field label="Moneda alterna">
              <Select value={second} onChange={setSecond} options={CURRENCY_OPTIONS} />
            </Field>
          </div>
          <div className="row-2">
            <Field label="Tipo de cambio"><input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} /></Field>
            <Field label="Impuesto %"><input inputMode="decimal" value={tax} onChange={(e) => setTax(e.target.value)} /></Field>
          </div>
          <button className="btn soft">{saved ? 'Guardado ✓' : 'Guardar perfil'}</button>
        </form>
      </Card>
    </section>
  )
}

const KIND_OPTIONS: { value: CategoryKind; label: string }[] = [
  { value: 'income', label: 'Ingreso' }, { value: 'expense', label: 'Gasto' }, { value: 'allocation', label: 'Sobre' },
]

function CategoryForm({ open, editing, onClose, onSaved, count }: {
  open: boolean; editing: Category | null; onClose: () => void; onSaved: () => Promise<void>; count: number
}) {
  const [name, setName] = useState('')
  const [kind, setKind] = useState<CategoryKind>('expense')
  const [color, setColor] = useState(CATEGORY_COLORS[0])
  const [icon, setIcon] = useState('circle')
  const [description, setDescription] = useState('')
  const [direction, setDirection] = useState<Direction>('less_is_better')
  const [planned, setPlanned] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setErr(null)
    setName(editing?.name ?? '')
    setKind(editing?.kind ?? 'expense')
    setColor(editing?.color ?? CATEGORY_COLORS[count % CATEGORY_COLORS.length])
    setIcon(editing?.icon ?? 'circle')
    setDescription(editing?.description ?? '')
    setDirection(editing?.direction ?? 'less_is_better')
    setPlanned(editing?.is_planned_purchases ?? false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing?.id])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return setErr('Ponle un nombre')
    try {
      await saveCategory({
        name: name.trim(), kind, color, icon, description: description.trim() || null, strategy: null,
        direction, is_planned_purchases: kind === 'expense' && planned, ...(editing ? {} : { sort_order: count }),
      }, editing?.id)
      await onSaved()
      onClose()
    } catch (e) { setErr((e as Error).message) }
  }

  async function archive() {
    if (!editing || !confirm(`¿Ocultar "${editing.name}"?`)) return
    await archiveCategory(editing.id)
    await onSaved()
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title={editing ? 'Editar categoría' : 'Nueva categoría'}>
      <form className="form" onSubmit={submit}>
        <Field label="Nombre"><input value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Tipo"><Segmented value={kind} onChange={(k) => { setKind(k); setDirection(k === 'expense' ? 'less_is_better' : 'more_is_better') }} options={KIND_OPTIONS} /></Field>
        <Field label="Color">
          <div className="color-row">
            {CATEGORY_COLORS.map((c) => (
              <button type="button" key={c} className={`color-dot ${c === color ? 'active' : ''}`} style={{ background: c }}
                aria-label={c} onClick={() => setColor(c)} />
            ))}
          </div>
        </Field>
        <Field label="Ícono">
          <div className="icon-row">
            {Object.keys(ICONS).map((k) => (
              <button type="button" key={k} className={`icon-pick ${k === icon ? 'active' : ''}`} onClick={() => setIcon(k)} aria-label={k}>
                <CatIcon icon={k} color={color} size={34} />
              </button>
            ))}
          </div>
        </Field>
        <Field label="Descripción (opcional)"><input value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
        {kind === 'expense' && (
          <label className="check">
            <input type="checkbox" checked={planned} onChange={(e) => setPlanned(e.target.checked)} />
            <span>Es de compras planeadas</span>
          </label>
        )}
        {err && <p className="error">{err}</p>}
        <div className="form-actions">
          {editing && <button type="button" className="btn ghost danger" onClick={archive}><Archive size={16} /> Ocultar</button>}
          <button className="btn primary grow">Guardar</button>
        </div>
      </form>
    </Sheet>
  )
}
