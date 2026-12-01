import { useEffect, useMemo, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { useApp } from '../state/AppState'
import { deleteTransaction, saveTransaction } from '../lib/api'
import { currencySymbol, money, todayISO } from '../lib/format'
import type { CategoryKind, Transaction } from '../lib/types'
import { Field, Segmented, Select, Sheet } from './ui'
import { DateField } from './Pickers'

export interface TxPreset {
  category_id?: string
  item_id?: string | null
  occurred_on?: string
  projectedHint?: { amount: number; currency: string } // muestra lo proyectado para comparar al vuelo
}

const KIND_LABEL: Record<CategoryKind, string> = { income: 'Ingreso', expense: 'Gasto', allocation: 'Sobre' }

export function TransactionForm({ open, onClose, editing, preset }: {
  open: boolean
  onClose: () => void
  editing?: Transaction | null
  preset?: TxPreset
}) {
  const { categories, items, profile, reload } = useApp()
  const cats = useMemo(() => categories.filter((c) => !c.archived), [categories])

  const [kind, setKind] = useState<CategoryKind>('expense')
  const [categoryId, setCategoryId] = useState('')
  const [itemId, setItemId] = useState<string>('')
  const [amount, setAmount] = useState('')
  const [hours, setHours] = useState('')
  const [currency, setCurrency] = useState('CRC')
  const [date, setDate] = useState(todayISO())
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  // Inicializa el formulario cada vez que se abre
  useEffect(() => {
    if (!open) return
    setErr(null)
    const base = profile?.base_currency ?? 'CRC'
    if (editing) {
      const c = cats.find((x) => x.id === editing.category_id)
      setKind(c?.kind ?? 'expense')
      setCategoryId(editing.category_id)
      setItemId(editing.item_id ?? '')
      setAmount(String(editing.amount))
      setHours(editing.hours != null ? String(editing.hours) : '')
      setCurrency(editing.currency)
      setDate(editing.occurred_on)
      setDescription(editing.description ?? '')
    } else {
      const c = cats.find((x) => x.id === preset?.category_id) ?? cats.find((x) => x.kind === 'expense')
      const it = items.find((x) => x.id === preset?.item_id)
      setKind(c?.kind ?? 'expense')
      setCategoryId(c?.id ?? '')
      setItemId(it?.id ?? '')
      setAmount('')
      setHours('')
      setCurrency(it?.currency ?? base)
      setDate(preset?.occurred_on ?? todayISO())
      setDescription('')
    }
    // Solo se reinicia al abrir o cambiar el movimiento editado (preset puede ser un objeto nuevo en cada render)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing?.id])

  const kindCats = cats.filter((c) => c.kind === kind)
  const catItems = items.filter((i) => i.category_id === categoryId && !i.archived)
  const item = items.find((i) => i.id === itemId)
  const isHourly = item?.calc_type === 'hourly'
  const currencies = [profile?.base_currency ?? 'CRC', profile?.secondary_currency ?? 'USD'].filter((v, i, a) => a.indexOf(v) === i)

  const onKind = (k: CategoryKind) => {
    setKind(k)
    const first = cats.find((c) => c.kind === k)
    setCategoryId(first?.id ?? '')
    setItemId('')
  }

  const onItem = (id: string) => {
    setItemId(id)
    const it = items.find((i) => i.id === id)
    if (it) setCurrency(it.currency)
  }

  const onHours = (h: string) => {
    setHours(h)
    if (item?.unit_rate) setAmount(String(Number(h || 0) * Number(item.unit_rate)))
  }

  const numericAmount = Number(amount.replace(',', '.'))
  const hint = preset?.projectedHint
  const diff = hint && amount ? hint.amount - numericAmount : null

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!categoryId) return setErr('Elige una categoría')
    if (!(numericAmount >= 0) || amount === '') return setErr('Escribe un monto válido')
    setSaving(true)
    try {
      await saveTransaction(
        {
          category_id: categoryId,
          item_id: itemId || null,
          amount: numericAmount,
          currency,
          hours: isHourly && hours ? Number(hours) : null,
          occurred_on: date,
          description: description.trim() || null,
        },
        editing?.id,
      )
      await reload()
      onClose()
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (!editing || !confirm('¿Eliminar este movimiento?')) return
    setSaving(true)
    try {
      await deleteTransaction(editing.id)
      await reload()
      onClose()
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={editing ? 'Editar movimiento' : 'Nuevo movimiento'}>
      <form onSubmit={submit} className="form">
        {!preset?.item_id && (
          <Segmented
            value={kind}
            onChange={onKind}
            options={(['expense', 'income', 'allocation'] as CategoryKind[]).map((k) => ({ value: k, label: KIND_LABEL[k] }))}
          />
        )}

        <div className="amount-input">
          <span>{currencySymbol(currency)}</span>
          <input
            inputMode="decimal"
            placeholder="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ''))}
            autoFocus
            aria-label="Monto"
          />
        </div>

        {hint && (
          <div className="compare-hint">
            <span className="muted small">Proyectado: {money(hint.amount, hint.currency)}</span>
            {diff != null && (
              <span className={`badge ${diff >= 0 ? 'pos' : 'neg'}`}>
                {diff >= 0 ? `Ahorras ${money(diff, hint.currency)}` : `Te pasas ${money(-diff, hint.currency)}`}
              </span>
            )}
          </div>
        )}

        <Field label="Categoría">
          <Select
            value={categoryId}
            onChange={(val) => { setCategoryId(val); setItemId('') }}
            options={kindCats.map((c) => ({ value: c.id, label: c.name }))}
            placeholder="Selecciona categoría"
          />
        </Field>

        <Field label="Rubro" hint={catItems.length ? undefined : 'Puedes crear rubros en la pestaña Plan'}>
          <Select
            value={itemId}
            onChange={onItem}
            options={[
              { value: '', label: 'Sin rubro específico' },
              ...catItems.map((i) => ({ value: i.id, label: i.name }))
            ]}
          />
        </Field>

        {isHourly && (
          <Field label="Horas" hint={`Tarifa: ${money(Number(item?.unit_rate ?? 0), item?.currency)} por hora`}>
            <input inputMode="decimal" value={hours} onChange={(e) => onHours(e.target.value)} placeholder="0" />
          </Field>
        )}

        <Field label="Fecha">
          <DateField value={date} onChange={setDate} quick />
        </Field>
        <Field label="Moneda">
          {currencies.length <= 3 ? (
            <Segmented<string> value={currency} onChange={setCurrency}
              options={currencies.map((c) => ({ value: c, label: `${currencySymbol(c).trim()} ${c}` }))} />
          ) : (
            <Select value={currency} onChange={setCurrency} options={currencies.map((c) => ({ value: c, label: c }))} />
          )}
        </Field>

        <Field label="Nota (opcional)">
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="¿En qué fue?" />
        </Field>

        {item?.taxable && kind === 'income' && (
          <p className="muted small">Registra el monto sin impuesto: el impuesto del mes se calcula automáticamente.</p>
        )}

        {err && <p className="error">{err}</p>}

        <div className="form-actions">
          {editing && (
            <button type="button" className="btn ghost danger" onClick={remove} disabled={saving}>
              <Trash2 size={16} /> Eliminar
            </button>
          )}
          <button className="btn primary grow" disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </Sheet>
  )
}
