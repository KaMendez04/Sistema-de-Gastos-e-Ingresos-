import { useEffect, useState } from 'react'
import { Archive } from 'lucide-react'
import { useApp } from '../state/AppState'
import { archiveItem, saveItem } from '../lib/api'
import type { BudgetItem, CalcType } from '../lib/types'
import { Field, Segmented, Select, Sheet } from './ui'

export function ItemForm({ open, onClose, editing, categoryId }: {
  open: boolean
  onClose: () => void
  editing?: BudgetItem | null
  categoryId?: string
}) {
  const { categories, profile, reload } = useApp()
  const [name, setName] = useState('')
  const [catId, setCatId] = useState('')
  const [currency, setCurrency] = useState('CRC')
  const [calc, setCalc] = useState<CalcType>('fixed')
  const [rate, setRate] = useState('')
  const [taxable, setTaxable] = useState(false)
  const [taxPayment, setTaxPayment] = useState(false)
  const [notes, setNotes] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setErr(null)
    setName(editing?.name ?? '')
    setCatId(editing?.category_id ?? categoryId ?? categories[0]?.id ?? '')
    setCurrency(editing?.currency ?? profile?.base_currency ?? 'CRC')
    setCalc(editing?.calc_type ?? 'fixed')
    setRate(editing?.unit_rate != null ? String(editing.unit_rate) : '')
    setTaxable(editing?.taxable ?? false)
    setTaxPayment(editing?.is_tax_payment ?? false)
    setNotes(editing?.notes ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing?.id, categoryId])

  const cat = categories.find((c) => c.id === catId)
  const currencies = [profile?.base_currency ?? 'CRC', profile?.secondary_currency ?? 'USD'].filter((v, i, a) => a.indexOf(v) === i)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return setErr('Ponle un nombre')
    if (calc === 'hourly' && !(Number(rate) > 0)) return setErr('Indica la tarifa por hora')
    setBusy(true)
    try {
      await saveItem(
        {
          name: name.trim(), category_id: catId, currency, calc_type: calc,
          unit_rate: calc === 'hourly' ? Number(rate) : null,
          taxable: cat?.kind === 'income' && taxable,
          is_tax_payment: cat?.kind === 'expense' && taxPayment,
          notes: notes.trim() || null,
        },
        editing?.id,
      )
      await reload()
      onClose()
    } catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }

  async function archive() {
    if (!editing || !confirm(`¿Ocultar "${editing.name}"? Sus movimientos se conservan.`)) return
    await archiveItem(editing.id)
    await reload()
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title={editing ? 'Editar rubro' : 'Nuevo rubro'}>
      <form className="form" onSubmit={submit}>
        <Field label="Nombre">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Internet, Salario, Audífonos" autoFocus />
        </Field>
        <Field label="Categoría">
          <Select
            value={catId}
            onChange={setCatId}
            options={categories.filter((c) => !c.archived).map((c) => ({ value: c.id, label: c.name }))}
            placeholder="Selecciona categoría"
          />
        </Field>
        <Field label="Moneda">
          <Segmented value={currency} onChange={setCurrency} options={currencies.map((c) => ({ value: c, label: c }))} />
        </Field>
        <Field label="¿Cómo se calcula?">
          <Segmented<CalcType> value={calc} onChange={setCalc}
            options={[{ value: 'fixed', label: 'Monto fijo' }, { value: 'hourly', label: 'Por horas' }]} />
        </Field>
        {calc === 'hourly' && (
          <Field label={`Tarifa por hora (${currency})`}>
            <input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="0" />
          </Field>
        )}
        {cat?.kind === 'income' && (
          <label className="check">
            <input type="checkbox" checked={taxable} onChange={(e) => setTaxable(e.target.checked)} />
            <span>Se le cobra impuesto en factura (ej. IVA). Se usa el % configurado en cada mes.</span>
          </label>
        )}
        {cat?.kind === 'expense' && (
          <label className="check">
            <input type="checkbox" checked={taxPayment} onChange={(e) => setTaxPayment(e.target.checked)} />
            <span>Aquí pago el impuesto cobrado: súmalo automáticamente a lo proyectado.</span>
          </label>
        )}
        <Field label="Detalle (opcional)">
          <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        {err && <p className="error">{err}</p>}
        <div className="form-actions">
          {editing && <button type="button" className="btn ghost danger" onClick={archive}><Archive size={16} /> Ocultar</button>}
          <button className="btn primary grow" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </Sheet>
  )
}
