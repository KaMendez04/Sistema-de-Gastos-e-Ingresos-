import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useApp } from '../state/AppState'
import { useSummary } from '../state/useSummary'
import { summarizeMonth } from '../lib/budget'
import { resolveTheme } from '../lib/themes'
import { money, pct, periodLabel, yearOf, yearPeriods } from '../lib/format'
import { Card, CatIcon, MonthSwitcher, PageHeader, Segmented } from '../components/ui'

type Mode = 'month' | 'year'

export default function Reports() {
  const [mode, setMode] = useState<Mode>('month')
  return (
    <div className="page">
      <PageHeader title="Reportes" subtitle="Cómo vas" />
      <Segmented<Mode> value={mode} onChange={setMode} options={[{ value: 'month', label: 'Mes' }, { value: 'year', label: 'Año' }]} />
      {mode === 'month' ? <MonthReport /> : <YearReport />}
    </div>
  )
}

function useChartTheme() {
  const { theme, customTheme } = useApp()
  return resolveTheme(theme, customTheme)
}

function Legend({ a, b }: { a: string; b: string }) {
  return (
    <div className="legend">
      <span><i style={{ background: 'var(--chart-plan)' }} />{a}</span>
      <span><i style={{ background: 'var(--chart-real)' }} />{b}</span>
    </div>
  )
}

function ChartTooltip({ active, payload, label, cur }: {
  active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string; cur: string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="chart-tip">
      <p className="tiny strong">{label}</p>
      {payload.map((p) => (
        <p key={p.name} className="tiny"><i style={{ background: p.color }} />{p.name}: {money(p.value, cur)}</p>
      ))}
    </div>
  )
}

function MonthReport() {
  const { profile } = useApp()
  const s = useSummary()
  const t = useChartTheme()
  if (!s || !profile) return null
  const cur = profile.base_currency

  const chartData = s.categories
    .filter((c) => c.projected > 0 || c.actual > 0)
    .map((c) => ({ name: c.category.name, Proyectado: Math.round(c.projected), Real: Math.round(c.actual) }))

  // Distribución del ingreso proyectado
  const income = s.income.projected
  const dist = [
    ...s.categories.filter((c) => c.category.kind !== 'income' && c.projected > 0)
      .map((c) => ({ key: c.category.id, name: c.category.name, color: c.category.color, icon: c.category.icon, value: c.projected })),
    ...(s.buffer.projected > 0 ? [{ key: 'buffer', name: 'Colchón libre', color: '#B4C8E8', icon: 'circle', value: s.buffer.projected }] : []),
  ]

  return (
    <>
      <MonthSwitcher />

      {/* Solo 2 stats clave */}
      <div className="stats">
        <Card className="stat">
          <p className="eyebrow">Colchón real</p>
          <p className={`stat-number ${s.buffer.actual >= 0 ? '' : 'neg-text'}`}>{money(s.buffer.actual, cur, { compact: true })}</p>
          <p className="muted tiny">plan {money(s.buffer.projected, cur, { compact: true })}</p>
          {s.carryIn > 0 && <p className="muted tiny">incluye {money(s.carryIn, cur, { compact: true })} del mes pasado</p>}
        </Card>
        <Card className="stat">
          <p className="eyebrow">Gastado</p>
          <p className="stat-number">{money(s.expenses.actual, cur, { compact: true })}</p>
          <p className="muted tiny">de {money(s.expenses.projected, cur, { compact: true })}</p>
        </Card>
      </div>

      {chartData.length > 0 && (
        <Card>
          <h2 className="card-title">Proyectado vs real</h2>
          <Legend a="Proyectado" b="Real" />
          <div style={{ height: Math.max(180, chartData.length * 58) }}>
            <ResponsiveContainer>
              <BarChart data={chartData} layout="vertical" margin={{ left: 0, right: 8, top: 4, bottom: 4 }} barGap={2} barCategoryGap="28%">
                <CartesianGrid horizontal={false} stroke={t.border} />
                <XAxis type="number" tickFormatter={(v) => money(v, cur, { compact: true })} tick={{ fill: t.muted, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" width={96} tick={{ fill: t.text, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: t.surface2 }} content={<ChartTooltip cur={cur} />} />
                <Bar dataKey="Proyectado" fill={t.chartPlan} radius={[0, 4, 4, 0]} barSize={10} />
                <Bar dataKey="Real" fill={t.chartReal} radius={[0, 4, 4, 0]} barSize={10} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {income > 0 && (
        <Card>
          <h2 className="card-title">¿A dónde va tu ingreso?</h2>
          <div className="dist">
            {dist.map((d) => (
              <div key={d.key} className="dist-row">
                <CatIcon icon={d.icon} color={d.color} size={28} />
                <div className="grow">
                  <div className="row-between"><span className="small">{d.name}</span><span className="small strong">{pct(d.value / income)}</span></div>
                  <div className="progress"><div className="progress-fill" style={{ width: `${Math.min(d.value / income, 1) * 100}%`, background: 'var(--accent)' }} /></div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </>
  )
}

function YearReport() {
  const app = useApp()
  const t = useChartTheme()
  const year = yearOf(app.period)

  const summaries = useMemo(() => {
    if (!app.profile) return []
    return yearPeriods(year).map((period) => summarizeMonth({
      period, profile: app.profile!, categories: app.categories, items: app.items,
      months: app.months, projections: app.projections, transactions: app.transactions,
    }))
  }, [app.profile, app.categories, app.items, app.months, app.projections, app.transactions, year])

  if (!app.profile) return null
  const cur = app.profile.base_currency
  const data = summaries.map((s) => ({
    name: periodLabel(s.period, true),
    Ingresos: Math.round(s.income.actual),
    Salidas: Math.round(s.expenses.actual + s.allocations.actual),
  }))

  const totals = {
    income: summaries.reduce((a, s) => a + s.income.actual, 0),
    expenses: summaries.reduce((a, s) => a + s.expenses.actual + s.allocations.actual, 0),
    buffer: summaries.reduce((a, s) => a + s.buffer.actual, 0),
  }

  return (
    <>
      <p className="muted small center">{year}</p>

      <div className="stats">
        <Card className="stat"><p className="eyebrow">Ingresos</p><p className="stat-number">{money(totals.income, cur, { compact: true })}</p></Card>
        <Card className="stat"><p className="eyebrow">Salidas</p><p className="stat-number">{money(totals.expenses, cur, { compact: true })}</p></Card>
      </div>

      <Card>
        <h2 className="card-title">Ingresos vs salidas</h2>
        <div className="legend">
          <span><i style={{ background: 'var(--chart-plan)' }} />Ingresos</span>
          <span><i style={{ background: 'var(--chart-real)' }} />Salidas</span>
        </div>
        <div style={{ height: 230 }}>
          <ResponsiveContainer>
            <BarChart data={data} margin={{ left: 0, right: 4, top: 8, bottom: 0 }} barGap={2} barCategoryGap="22%">
              <CartesianGrid vertical={false} stroke={t.border} />
              <XAxis dataKey="name" tick={{ fill: t.muted, fontSize: 10 }} axisLine={false} tickLine={false} interval={0} />
              <YAxis tickFormatter={(v) => money(v, cur, { compact: true })} tick={{ fill: t.muted, fontSize: 10 }} axisLine={false} tickLine={false} width={52} />
              <Tooltip cursor={{ fill: t.surface2 }} content={<ChartTooltip cur={cur} />} />
              <Bar dataKey="Ingresos" fill={t.chartPlan} radius={[4, 4, 0, 0]} maxBarSize={10} />
              <Bar dataKey="Salidas" fill={t.chartReal} radius={[4, 4, 0, 0]} maxBarSize={10} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </>
  )
}
