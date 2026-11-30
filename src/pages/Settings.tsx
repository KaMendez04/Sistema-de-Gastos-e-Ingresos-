import { useEffect, useState } from 'react'
import { Archive, Bell, Check, ChevronLeft, ChevronRight, Download, Fingerprint, KeyRound, LogOut, Plus, ShieldCheck, Trash2 } from 'lucide-react'
import { Capacitor } from '@capacitor/core'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../state/AppState'
import { supabase } from '../lib/supabase'
import { archiveCategory, saveCategory, updateProfile } from '../lib/api'
import { CURRENCY_OPTIONS } from '../lib/format'
import { CATEGORY_COLORS, DEFAULT_CUSTOM, THEMES, buildCustom } from '../lib/themes'
import type { Category, CategoryKind, CustomTheme, Direction, ThemeName } from '../lib/types'
import { Card, CatIcon, Field, ICONS, PageHeader, Segmented, Select, Sheet } from '../components/ui'
import { Disclaimer, LegalSheet } from '../components/Legal'
import { clearLock, deviceLockInfo, getLockMode, setDeviceLock, setPinLock, unlockWithDevice, type LockMode } from '../lib/lock'
import { exportData, type ExportFormat } from '../lib/exportData'
import { applyNotifSettings, cancelAllNotifications, ensurePermission, getNotifSettings, notificationsSupported, syncPurchaseReminders, type NotifSettings } from '../lib/notify'
import { money } from '../lib/format'
import { isStrongPassword } from '../lib/password'
import { PasswordChecklist, PasswordField } from '../components/PasswordField'
import { traducir } from './Login'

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

      <SecurityCard />

      <RemindersCard />

      <DataCard />

      <LegalCard />

      <button className="btn ghost danger" onClick={() => supabase.auth.signOut()}><LogOut size={16} /> Cerrar sesión</button>

      <CategoryForm open={editing !== null} editing={editing === 'new' ? null : editing}
        onClose={() => setEditing(null)} onSaved={reload} count={categories.length} />
    </div>
  )
}

function ThemePicker() {
  const { theme, customTheme, setTheme } = useApp()
  const [custom, setCustom] = useState<CustomTheme>(customTheme ?? DEFAULT_CUSTOM)
  const [openRole, setOpenRole] = useState<ColorKey | null>(null)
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
          <Field label="Estilo">
            <Segmented<'light' | 'dark'> value={custom.dark ? 'dark' : 'light'}
              onChange={(v) => updateCustom({ dark: v === 'dark' })}
              options={[{ value: 'light', label: 'Claro' }, { value: 'dark', label: 'Oscuro' }]} />
          </Field>
          <div className="plan-list">
            {COLOR_ROLES.map((r) => (
              <ColorRow key={r.key} label={r.label} hint={r.hint} value={custom[r.key]}
                swatches={r.swatches[custom.dark ? 'dark' : 'light']}
                open={openRole === r.key} onToggle={() => setOpenRole(openRole === r.key ? null : r.key)}
                onChange={(v) => updateCustom({ [r.key]: v })} />
            ))}
          </div>
        </Card>
      )}
    </section>
  )
}

type ColorKey = 'bg' | 'surface' | 'text' | 'accent'
const COLOR_ROLES: { key: ColorKey; label: string; hint: string; swatches: { light: string[]; dark: string[] } }[] = [
  { key: 'bg', label: 'Fondo', hint: 'Detrás de todo', swatches: {
    light: ['#FBF8F6', '#F3F0EA', '#F2F1ED', '#F6F4FA', '#F1F5F3', '#FAF6EE', '#F4F6F8'],
    dark: ['#151214', '#1A1A1F', '#161A18', '#1C1917', '#12161C', '#201A1E', '#181818'] } },
  { key: 'surface', label: 'Tarjetas', hint: 'Cajas y listas', swatches: {
    light: ['#FFFFFF', '#FCFAF7', '#F7F4EF', '#FAF8FC', '#F8FBF9', '#FFFDF8', '#F9FAFB'],
    dark: ['#1F1B1D', '#23232A', '#1E2420', '#262120', '#1B2028', '#2A2226', '#222222'] } },
  { key: 'text', label: 'Texto', hint: 'Letras', swatches: {
    light: ['#2D2629', '#34444A', '#3A332E', '#1F2430', '#2E3A33', '#3B2F3A', '#222222'],
    dark: ['#F2EBED', '#EDE8E1', '#E6ECEF', '#F0EEF5', '#E8EFEA', '#F5EFE6', '#FFFFFF'] } },
  { key: 'accent', label: 'Acento', hint: 'Botones y detalles', swatches: {
    light: ['#C4848F', '#8C6F60', '#34444A', '#7A8C6E', '#6F7FB8', '#B5654F', '#9A7BB0'],
    dark: ['#E3A8B3', '#C9A898', '#9FB4BC', '#A9BD9C', '#A3B0E3', '#E0A08C', '#C7AEDA'] } },
]

function ColorRow({ label, hint, value, swatches, open, onToggle, onChange }: {
  label: string; hint: string; value: string; swatches: string[]; open: boolean; onToggle: () => void; onChange: (v: string) => void
}) {
  const [hex, setHex] = useState(value)
  useEffect(() => setHex(value), [value])
  const commitHex = (v: string) => {
    const clean = v.trim().startsWith('#') ? v.trim() : `#${v.trim()}`
    setHex(clean)
    if (/^#[0-9a-fA-F]{6}$/.test(clean)) onChange(clean.toUpperCase())
  }
  return (
    <div className="color-role">
      <button type="button" className="plan-row plain" onClick={onToggle} aria-expanded={open}>
        <span className="color-dot static" style={{ background: value }} />
        <div className="grow left">
          <p>{label}</p>
          <p className="muted tiny">{hint}</p>
        </div>
        <span className="muted tiny mono">{value.toUpperCase()}</span>
      </button>
      {open && (
        <div className="color-panel">
          <div className="color-row">
            {swatches.map((c) => (
              <button type="button" key={c} className={`color-dot ${c.toLowerCase() === value.toLowerCase() ? 'active' : ''}`}
                style={{ background: c }} aria-label={c} onClick={() => onChange(c)} />
            ))}
            <label className="color-dot more" aria-label="Elegir otro color">
              <Plus size={14} />
              <input type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} />
            </label>
          </div>
          <input className="hex-input" value={hex} maxLength={7} spellCheck={false} autoCapitalize="characters"
            onChange={(e) => commitHex(e.target.value)} placeholder="#RRGGBB" aria-label={`Código de color para ${label}`} />
        </div>
      )}
    </div>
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
          <button className="btn soft">{saved ? <><Check size={16} /> Guardado</> : 'Guardar perfil'}</button>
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

// ---------- Seguridad ----------
function SecurityCard() {
  const native = Capacitor.isNativePlatform()
  const [mode, setMode] = useState<LockMode>(getLockMode)
  const [device, setDevice] = useState<{ available: boolean; biometry: boolean }>({ available: false, biometry: false })
  const [pinOpen, setPinOpen] = useState(false)
  const [pwOpen, setPwOpen] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => { deviceLockInfo().then(setDevice) }, [])

  async function choose(next: LockMode) {
    setMsg(null)
    if (next === mode) return
    if (next === 'off') { clearLock(); setMode('off'); return }
    if (next === 'pin') { setPinOpen(true); return }
    if (!device.available) {
      setMsg('Tu celular no tiene huella, cara, PIN ni patrón configurado. Actívalo en los ajustes del teléfono.')
      return
    }
    // Se pide una vez para confirmar que funciona
    if (await unlockWithDevice()) { setDeviceLock(); setMode('device') }
  }

  const options: { value: LockMode; label: string }[] = [
    { value: 'off', label: 'No' },
    ...(native ? [{ value: 'device' as LockMode, label: device.biometry ? 'Huella / cara' : 'Del celular' }] : []),
    { value: 'pin', label: 'PIN' },
  ]

  return (
    <section data-tour="security">
      <h2 className="section-title">Seguridad</h2>
      <Card className="form">
        <div className="row-icon">
          <span className="soft-icon"><Fingerprint size={18} /></span>
          <div className="grow">
            <p>Bloquear la app</p>
            <p className="muted tiny">
              {native
                ? 'Al abrirla o al volver después de 30 segundos, te pide tu huella, cara o el bloqueo del celular.'
                : 'Al abrirla, te pide un PIN.'}
            </p>
          </div>
        </div>
        <Segmented<LockMode> value={mode} onChange={choose} options={options} />
        {mode === 'device' && <p className="muted tiny">Si la huella falla, puedes usar el PIN o patrón de tu celular.</p>}
        {mode === 'pin' && <button type="button" className="btn soft" onClick={() => setPinOpen(true)}><KeyRound size={16} /> Cambiar PIN</button>}
        {msg && <p className="error">{msg}</p>}
      </Card>
      <Card className="plan-list">
        <button type="button" className="plan-row plain" onClick={() => setPwOpen(true)}>
          <span className="soft-icon"><KeyRound size={18} /></span>
          <div className="grow left">
            <p>Cambiar contraseña</p>
            <p className="muted tiny">La que usas para entrar con tu correo.</p>
          </div>
          <ChevronRight size={18} className="muted" />
        </button>
      </Card>
      <PinSheet open={pinOpen} onClose={() => setPinOpen(false)} onSaved={() => { setMode('pin'); setPinOpen(false) }} />
      <ChangePasswordSheet open={pwOpen} onClose={() => setPwOpen(false)} />
    </section>
  )
}

function ChangePasswordSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { session } = useApp()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ type: 'ok' | 'error'; text: string } | null>(null)
  useEffect(() => { if (open) { setCurrent(''); setNext(''); setConfirm(''); setMsg(null) } }, [open])

  async function save(e: React.FormEvent) {
    e.preventDefault()
    const email = session?.user.email
    if (!email) return
    if (!isStrongPassword(next)) return setMsg({ type: 'error', text: 'La contraseña nueva todavía no cumple todos los requisitos.' })
    if (next !== confirm) return setMsg({ type: 'error', text: 'Las contraseñas nuevas no coinciden.' })
    if (next === current) return setMsg({ type: 'error', text: 'La contraseña nueva debe ser diferente a la actual.' })
    setBusy(true); setMsg(null)
    // Primero se confirma que la contraseña actual es correcta
    const check = await supabase.auth.signInWithPassword({ email, password: current })
    if (check.error) {
      setBusy(false)
      return setMsg({ type: 'error', text: /invalid login/i.test(check.error.message) ? 'La contraseña actual no es correcta.' : traducir(check.error.status ?? 0, check.error.message, 'signin') })
    }
    const { error } = await supabase.auth.updateUser({ password: next })
    setBusy(false)
    if (error) return setMsg({ type: 'error', text: traducir(error.status ?? 0, error.message, 'update') })
    setMsg({ type: 'ok', text: 'Listo, tu contraseña se cambió.' })
    setTimeout(onClose, 1400)
  }

  return (
    <Sheet open={open} onClose={onClose} title="Cambiar contraseña">
      <form className="form" onSubmit={save}>
        <PasswordField label="Contraseña actual" value={current} onChange={setCurrent} autoComplete="current-password" limit={false} />
        <PasswordField label="Contraseña nueva" value={next} onChange={setNext} placeholder="8 a 30 caracteres" />
        <PasswordField label="Confirmar contraseña nueva" value={confirm} onChange={setConfirm} />
        <PasswordChecklist value={next} confirm={confirm} />
        {msg && <p className={msg.type}>{msg.text}</p>}
        <button className="btn primary" disabled={busy}>{busy ? 'Guardando…' : 'Cambiar contraseña'}</button>
      </form>
    </Sheet>
  )
}

function PinSheet({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const [pin, setPin] = useState('')
  const [pin2, setPin2] = useState('')
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => { if (open) { setPin(''); setPin2(''); setErr(null) } }, [open])

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!/^\d{4,6}$/.test(pin)) return setErr('El PIN debe tener de 4 a 6 números.')
    if (pin !== pin2) return setErr('Los PIN no coinciden.')
    await setPinLock(pin)
    onSaved()
  }
  const only = (v: string) => v.replace(/\D/g, '').slice(0, 6)

  return (
    <Sheet open={open} onClose={onClose} title="PIN de la app">
      <form className="form" onSubmit={save}>
        <p className="muted small">Se guarda cifrado y solo en este celular. Si lo olvidas, cierras sesión y vuelves a entrar con tu correo.</p>
        <Field label="Nuevo PIN (4 a 6 números)">
          <input type="password" inputMode="numeric" autoComplete="off" value={pin} onChange={(e) => setPin(only(e.target.value))} />
        </Field>
        <Field label="Repite el PIN">
          <input type="password" inputMode="numeric" autoComplete="off" value={pin2} onChange={(e) => setPin2(only(e.target.value))} />
        </Field>
        {err && <p className="error">{err}</p>}
        <button className="btn primary">Guardar PIN</button>
      </form>
    </Sheet>
  )
}

// ---------- Tus datos ----------
function DataCard() {
  const [busy, setBusy] = useState<ExportFormat | null>(null)
  const [msg, setMsg] = useState<{ type: 'ok' | 'error'; text: string } | null>(null)
  const [deleting, setDeleting] = useState(false)

  async function run(f: ExportFormat) {
    setBusy(f); setMsg(null)
    try {
      await exportData(f)
      if (!Capacitor.isNativePlatform()) setMsg({ type: 'ok', text: 'Listo, revisa tus descargas.' })
    } catch (e) {
      const m = (e as Error).message
      if (!/cancel/i.test(m)) setMsg({ type: 'error', text: 'No se pudo exportar: ' + m })
    } finally { setBusy(null) }
  }

  return (
    <section data-tour="data">
      <h2 className="section-title">Tus datos</h2>
      <Card className="form">
        <div className="row-icon">
          <span className="soft-icon"><Download size={18} /></span>
          <div className="grow">
            <p>Descargar todo</p>
            <p className="muted tiny">Plan, movimientos, rubros y categorías de todos los años.</p>
          </div>
        </div>
        <div className="row-2">
          <button type="button" className="btn soft" disabled={!!busy} onClick={() => run('xlsx')}>
            {busy === 'xlsx' ? 'Preparando…' : 'Excel'}
          </button>
          <button type="button" className="btn soft" disabled={!!busy} onClick={() => run('csv')}>
            {busy === 'csv' ? 'Preparando…' : 'CSV'}
          </button>
        </div>
        {msg && <p className={msg.type}>{msg.text}</p>}
        <button type="button" className="btn ghost danger" onClick={() => setDeleting(true)}><Trash2 size={16} /> Eliminar mi cuenta</button>
      </Card>
      <DeleteAccountSheet open={deleting} onClose={() => setDeleting(false)} onExport={() => run('xlsx')} />
    </section>
  )
}

function DeleteAccountSheet({ open, onClose, onExport }: { open: boolean; onClose: () => void; onExport: () => void }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => { if (open) { setText(''); setErr(null) } }, [open])
  const ok = text.trim().toUpperCase() === 'ELIMINAR'

  async function remove() {
    if (!ok) return
    setBusy(true); setErr(null)
    const { error } = await supabase.rpc('delete_my_account')
    if (error) {
      setBusy(false)
      return setErr(/function|schema cache/i.test(error.message)
        ? 'Falta activar esta opción en la base de datos (archivo 0003_delete_account.sql).'
        : error.message)
    }
    clearLock()
    await cancelAllNotifications().catch(() => {})
    try { localStorage.removeItem('mp.tour.seen') } catch { /* sin almacenamiento */ }
    await supabase.auth.signOut({ scope: 'local' })
  }

  return (
    <Sheet open={open} onClose={onClose} title="Eliminar cuenta">
      <div className="form">
        <p>Se borrarán <b>para siempre</b> tu cuenta y todos tus datos: plan, movimientos, compras y categorías. No se puede deshacer.</p>
        <button type="button" className="btn soft" onClick={onExport}><Download size={16} /> Descargar mis datos antes (Excel)</button>
        <Field label='Escribe "ELIMINAR" para confirmar'>
          <input value={text} onChange={(e) => setText(e.target.value)} autoCapitalize="characters" autoComplete="off" />
        </Field>
        {err && <p className="error">{err}</p>}
        <button type="button" className="btn danger-fill" disabled={!ok || busy} onClick={remove}>
          <Trash2 size={16} /> {busy ? 'Eliminando…' : 'Eliminar definitivamente'}
        </button>
      </div>
    </Sheet>
  )
}

// ---------- Términos ----------
function LegalCard() {
  const [open, setOpen] = useState(false)
  return (
    <section data-tour="legal">
      <h2 className="section-title">Acerca de</h2>
      <Card className="plan-list">
        <button className="plan-row plain" onClick={() => setOpen(true)}>
          <span className="soft-icon"><ShieldCheck size={18} /></span>
          <div className="grow left">
            <p>Términos y privacidad</p>
            <p className="muted tiny">Tus datos son privados y no se comparten.</p>
          </div>
          <ChevronRight size={18} className="muted" />
        </button>
      </Card>
      <Disclaimer />
      <LegalSheet open={open} onClose={() => setOpen(false)} />
    </section>
  )
}

// ---------- Recordatorios ----------
function RemindersCard() {
  const { categories, items, projections, profile } = useApp()
  const supported = notificationsSupported()
  const [s, setS] = useState<NotifSettings>(getNotifSettings)
  const [msg, setMsg] = useState<string | null>(null)

  async function update(patch: Partial<NotifSettings>) {
    setMsg(null)
    const next = { ...s, ...patch }
    const turningOn = Object.entries(patch).some(([k, v]) => k !== 'time' && v === true)
    if (turningOn && !(await ensurePermission())) {
      setMsg('Las notificaciones están bloqueadas. Actívalas en los ajustes del celular → Apps → Mi Presupuesto → Notificaciones.')
      return
    }
    setS(next)
    try {
      await applyNotifSettings(next)
      if ('purchases' in patch && profile) {
        await syncPurchaseReminders({ categories, items, projections, formatMoney: (n) => money(n, profile.base_currency) })
      }
    } catch (e) { setMsg('No se pudieron programar: ' + (e as Error).message) }
  }

  return (
    <section data-tour="reminders">
      <h2 className="section-title">Recordatorios</h2>
      <Card className="form">
        <div className="row-icon">
          <span className="soft-icon"><Bell size={18} /></span>
          <div className="grow">
            <p>Notificaciones</p>
            <p className="muted tiny">
              {supported ? 'Las programa tu celular; no se envía nada a ningún servidor.' : 'Funcionan en la app del celular.'}
            </p>
          </div>
        </div>
        <label className="check">
          <input type="checkbox" disabled={!supported} checked={s.daily} onChange={(e) => update({ daily: e.target.checked })} />
          <span>Recordarme anotar mis movimientos cada día</span>
        </label>
        {s.daily && (
          <Field label="Hora del recordatorio">
            <input type="time" value={s.time} onChange={(e) => e.target.value && update({ time: e.target.value })} />
          </Field>
        )}
        <label className="check">
          <input type="checkbox" disabled={!supported} checked={s.month} onChange={(e) => update({ month: e.target.checked })} />
          <span>Inicio de mes (armar el plan) y cierre de mes (ver el reporte)</span>
        </label>
        <label className="check">
          <input type="checkbox" disabled={!supported} checked={s.purchases} onChange={(e) => update({ purchases: e.target.checked })} />
          <span>Avisarme el día 1 qué compras tengo planeadas ese mes</span>
        </label>
        {msg && <p className="error">{msg}</p>}
      </Card>
    </section>
  )
}
