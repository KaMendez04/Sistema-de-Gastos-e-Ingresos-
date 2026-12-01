import { Capacitor } from '@capacitor/core'
import { supabase } from './supabase'

/**
 * Descarga TODOS los datos de la cuenta (todos los años) y los entrega como
 * Excel (.xlsx, una hoja por tabla) o CSV (un archivo por tabla).
 * En el celular se abre el menú de "Compartir" para guardarlo o enviarlo.
 */
export type ExportFormat = 'xlsx' | 'csv'

async function all(table: string, order: string) {
  const { data, error } = await supabase.from(table).select('*').order(order)
  if (error) throw new Error(error.message)
  return (data ?? []) as Record<string, unknown>[]
}

async function collect() {
  const [profiles, categories, items, months, projections, transactions] = await Promise.all([
    all('profiles', 'id'), all('categories', 'sort_order'), all('budget_items', 'sort_order'),
    all('budget_months', 'period'), all('projections', 'period'), all('transactions', 'occurred_on'),
  ])
  // Suscripciones (si la tabla todavía no existe, la hoja sale vacía)
  const subscriptions = await all('subscriptions', 'start_date').catch(() => [] as Record<string, unknown>[])
  const cat = new Map(categories.map((c) => [c.id, c.name as string]))
  const item = new Map(items.map((i) => [i.id, i]))

  // Hojas legibles: nombres en vez de ids internos
  return {
    Movimientos: transactions.map((t) => ({
      Fecha: t.occurred_on, Categoría: cat.get(t.category_id) ?? '', Rubro: (item.get(t.item_id)?.name as string) ?? '',
      Descripción: t.description ?? '', Monto: t.amount, Moneda: t.currency ?? '', Horas: t.hours ?? '',
    })),
    Plan: projections.map((p) => {
      const it = item.get(p.item_id)
      return {
        Mes: String(p.period).slice(0, 7), Categoría: cat.get(it?.category_id) ?? '', Rubro: (it?.name as string) ?? '',
        Proyectado: p.amount, Nota: p.note ?? '',
      }
    }),
    Rubros: items.map((i) => ({
      Categoría: cat.get(i.category_id) ?? '', Rubro: i.name, Moneda: i.currency, Cálculo: i.calc_type === 'hourly' ? 'Por hora' : 'Fijo',
      'Tarifa por hora': i.unit_rate ?? '', 'Lleva impuesto': i.taxable ? 'Sí' : 'No', Archivado: i.archived ? 'Sí' : 'No', Notas: i.notes ?? '',
    })),
    Suscripciones: subscriptions.map((s) => ({
      Nombre: s.name, Monto: s.amount, Moneda: s.currency,
      Frecuencia: ({ weekly: 'Semanal', monthly: 'Mensual', yearly: 'Anual' } as Record<string, string>)[s.frequency as string] ?? s.frequency,
      'Próximo cobro / inicio': s.start_date, 'Prueba gratis': s.is_trial ? 'Sí' : 'No',
      Aviso: Number(s.remind_days) < 0 ? 'Sin aviso' : `${s.remind_days} día(s) antes`, Activa: s.active ? 'Sí' : 'No', Notas: s.notes ?? '',
    })),
    Categorías: categories.map((c) => ({
      Nombre: c.name, Tipo: { income: 'Ingreso', expense: 'Gasto', allocation: 'Sobre' }[c.kind as string] ?? c.kind,
      Descripción: c.description ?? '', Archivada: c.archived ? 'Sí' : 'No',
    })),
    Meses: months.map((m) => ({ Mes: String(m.period).slice(0, 7), 'Tipo de cambio': m.exchange_rate, 'Impuesto %': m.tax_rate, Notas: m.notes ?? '' })),
    Perfil: profiles.map((p) => ({
      Nombre: p.display_name ?? '', 'Moneda principal': p.base_currency, 'Moneda alterna': p.secondary_currency,
      'Tipo de cambio': p.default_exchange_rate, 'Impuesto %': p.default_tax_rate,
    })),
  }
}

export async function exportData(format: ExportFormat) {
  const XLSX = await import('xlsx')
  const sheets = await collect()
  const stamp = new Date().toISOString().slice(0, 10)
  const files: { name: string; base64: string; mime: string }[] = []

  if (format === 'xlsx') {
    const wb = XLSX.utils.book_new()
    for (const [name, rows] of Object.entries(sheets)) {
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), name)
    }
    files.push({
      name: `mi-presupuesto-${stamp}.xlsx`,
      base64: XLSX.write(wb, { type: 'base64', bookType: 'xlsx' }),
      mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
  } else {
    for (const [name, rows] of Object.entries(sheets)) {
      // BOM para que Excel lea bien tildes y ñ
      const csv = '﻿' + XLSX.utils.sheet_to_csv(XLSX.utils.json_to_sheet(rows))
      const slug = name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
      files.push({ name: `mi-presupuesto-${slug}-${stamp}.csv`, base64: toBase64(csv), mime: 'text/csv' })
    }
  }

  if (Capacitor.isNativePlatform()) {
    const { Filesystem, Directory } = await import('@capacitor/filesystem')
    const { Share } = await import('@capacitor/share')
    const uris: string[] = []
    for (const f of files) {
      const r = await Filesystem.writeFile({ path: f.name, data: f.base64, directory: Directory.Cache })
      uris.push(r.uri)
    }
    await Share.share({ title: 'Mis datos de Mi Presupuesto', files: uris })
  } else {
    for (const f of files) {
      const a = document.createElement('a')
      a.href = `data:${f.mime};base64,${f.base64}`
      a.download = f.name
      a.click()
    }
  }
}

function toBase64(text: string) {
  const bytes = new TextEncoder().encode(text)
  let bin = ''
  bytes.forEach((b) => { bin += String.fromCharCode(b) })
  return btoa(bin)
}
