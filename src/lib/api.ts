import { supabase } from './supabase'
import type { BudgetItem, Category, Profile, Transaction } from './types'

async function run<T>(p: PromiseLike<{ data: T; error: { message: string } | null }>) {
  const { data, error } = await p
  if (error) throw new Error(error.message)
  return data
}

// ---------- Movimientos ----------
export type TxInput = Omit<Transaction, 'id' | 'user_id' | 'created_at'>

export const saveTransaction = (tx: TxInput, id?: string) =>
  id
    ? run(supabase.from('transactions').update(tx).eq('id', id))
    : run(supabase.from('transactions').insert(tx))

export const deleteTransaction = (id: string) => run(supabase.from('transactions').delete().eq('id', id))

// ---------- Proyecciones ----------
export async function setProjection(itemId: string, period: string, amount: number) {
  return run(
    supabase.from('projections').upsert({ item_id: itemId, period, amount }, { onConflict: 'item_id,period' }),
  )
}

/** Copia el monto de un rubro a varios meses a la vez. */
export async function setProjectionMany(itemId: string, periods: string[], amount: number) {
  return run(
    supabase.from('projections').upsert(
      periods.map((period) => ({ item_id: itemId, period, amount })),
      { onConflict: 'item_id,period' },
    ),
  )
}

/** Copia TODO lo proyectado de un mes a otros meses. */
export async function copyMonth(from: { item_id: string; amount: number }[], periods: string[]) {
  const rows = periods.flatMap((period) => from.map((p) => ({ item_id: p.item_id, period, amount: p.amount })))
  if (!rows.length) return
  return run(supabase.from('projections').upsert(rows, { onConflict: 'item_id,period' }))
}

// ---------- Configuración del mes ----------
export async function setMonthSettings(period: string, exchange_rate: number, tax_rate: number) {
  return run(
    supabase.from('budget_months').upsert({ period, exchange_rate, tax_rate }, { onConflict: 'user_id,period' }),
  )
}

// ---------- Rubros ----------
export type ItemInput = Omit<BudgetItem, 'id' | 'user_id' | 'archived'>
export const saveItem = (item: Partial<ItemInput>, id?: string) =>
  id
    ? run(supabase.from('budget_items').update(item).eq('id', id).select().single<BudgetItem>())
    : run(supabase.from('budget_items').insert(item).select().single<BudgetItem>())
export const archiveItem = (id: string) => run(supabase.from('budget_items').update({ archived: true }).eq('id', id))

// ---------- Categorías ----------
export type CategoryInput = Omit<Category, 'id' | 'user_id' | 'archived'>
export const saveCategory = (c: Partial<CategoryInput>, id?: string) =>
  id ? run(supabase.from('categories').update(c).eq('id', id)) : run(supabase.from('categories').insert(c))
export const archiveCategory = (id: string) => run(supabase.from('categories').update({ archived: true }).eq('id', id))

// ---------- Perfil ----------
export const updateProfile = (id: string, p: Partial<Profile>) => run(supabase.from('profiles').update(p).eq('id', id))

// ---------- Proyecciones (borrar) ----------
export const deleteProjections = (itemId: string, periods: string[]) =>
  periods.length ? run(supabase.from('projections').delete().eq('item_id', itemId).in('period', periods)) : Promise.resolve(null)

export const unarchiveItem = (id: string) => run(supabase.from('budget_items').update({ archived: false }).eq('id', id))
