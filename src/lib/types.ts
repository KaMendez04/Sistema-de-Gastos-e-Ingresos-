export type CategoryKind = 'income' | 'expense' | 'allocation'
export type Direction = 'more_is_better' | 'less_is_better'
export type CalcType = 'fixed' | 'hourly'
export type ThemeName = 'light' | 'dark' | 'palette1' | 'palette2' | 'custom'

export interface Profile {
  id: string
  display_name: string | null
  base_currency: string
  secondary_currency: string
  default_exchange_rate: number
  default_tax_rate: number
  theme: ThemeName
  custom_theme: CustomTheme | null
}

export interface CustomTheme {
  bg: string
  surface: string
  text: string
  accent: string
  dark: boolean
}

export interface Category {
  id: string
  user_id: string
  name: string
  kind: CategoryKind
  color: string
  icon: string
  description: string | null
  strategy: string | null
  is_planned_purchases: boolean
  direction: Direction
  sort_order: number
  archived: boolean
}

export interface BudgetItem {
  id: string
  user_id: string
  category_id: string
  name: string
  currency: string
  calc_type: CalcType
  unit_rate: number | null
  taxable: boolean
  is_tax_payment: boolean
  notes: string | null
  sort_order: number
  archived: boolean
}

export interface BudgetMonth {
  id: string
  user_id: string
  period: string // YYYY-MM-01
  exchange_rate: number
  tax_rate: number
  notes: string | null
}

export interface Projection {
  id: string
  user_id: string
  item_id: string
  period: string
  amount: number
  note: string | null
}

export interface Transaction {
  id: string
  user_id: string
  category_id: string
  item_id: string | null
  occurred_on: string // YYYY-MM-DD
  amount: number
  currency: string
  hours: number | null
  description: string | null
  created_at: string
}

export type Frequency = 'weekly' | 'monthly' | 'yearly'

export interface Subscription {
  id: string
  user_id: string
  item_id: string | null
  name: string
  amount: number
  currency: string
  frequency: Frequency
  start_date: string // YYYY-MM-DD: próximo cobro o fin de la prueba gratis
  is_trial: boolean
  remind_days: number // -1 = sin aviso
  active: boolean
  notes: string | null
  created_at: string
}
