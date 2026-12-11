'use client'

import { useEffect, useMemo, useState } from 'react'
import { dayLabel } from '@/components/hourly-stats'

// Calendario de visitas por DÍA (sin hora) para ver cómo varían a lo largo de 30 días, 90 días o todo el historial.
// Cada mes es un calendario con la semana empezando en lunes. Los datos salen de /api/daily, que solo responde con
// la contraseña de admin. Cómo se guardan: lib/daily-stats.ts.

export type CalendarRange = '30' | '90' | 'all'

type Response = { range: CalendarRange; from: string; to: string; total: number; counts: Record<string, number> }
type Cell = { date: string; day: number; n: number }
type Month = { key: string; label: string; short: string; total: number; weeks: (Cell | null)[][] }

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
const DAY_MS = 24 * 60 * 60 * 1000

// Las fechas «AAAA-MM-DD» se tratan como fecha pura (a mediodía UTC), sin zona horaria, para que nunca se corran un día.
const toTime = (date: string) => new Date(`${date}T12:00:00Z`).getTime()
const toDate = (time: number) => new Date(time).toISOString().slice(0, 10)
const mondayFirst = (date: string) => (new Date(toTime(date)).getUTCDay() + 6) % 7

function monthName(key: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat('es-ES', { ...options, timeZone: 'UTC' }).format(new Date(`${key}-01T12:00:00Z`))
}

function buildMonths(from: string, to: string, counts: Record<string, number>): Month[] {
  const byMonth = new Map<string, Cell[]>()
  for (let t = toTime(from); t <= toTime(to); t += DAY_MS) {
    const date = toDate(t)
    const key = date.slice(0, 7)
    const cells = byMonth.get(key) ?? []
    cells.push({ date, day: Number(date.slice(8, 10)), n: counts[date] ?? 0 })
    byMonth.set(key, cells)
  }
  return [...byMonth.entries()].map(([key, cells]) => {
    const flat: (Cell | null)[] = [...Array.from({ length: mondayFirst(cells[0].date) }, () => null), ...cells]
    while (flat.length % 7 !== 0) flat.push(null)
    const weeks = Array.from({ length: flat.length / 7 }, (_, w) => flat.slice(w * 7, w * 7 + 7))
    return {
      key,
      label: monthName(key, { month: 'long', year: 'numeric' }),
      short: monthName(key, { month: 'short', year: '2-digit' }),
      total: cells.reduce((s, c) => s + c.n, 0),
      weeks,
    }
  })
}

const TITLES: Record<CalendarRange, string> = {
  '30': 'Visitas por día · últimos 30 días',
  '90': 'Visitas por día · últimos 90 días',
  all: 'Visitas por día · historial completo',
}

export function VisitsCalendar({
  password,
  range,
  reloadKey = 0,
}: {
  password: string
  range: CalendarRange
  reloadKey?: number
}) {
  const [data, setData] = useState<Response | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      setLoading(true)
      setError('')
      try {
        const res = await fetch(`/api/daily?range=${range}`, { cache: 'no-store', headers: { 'x-admin-password': password } })
        const json = await res.json().catch(() => null)
        if (!res.ok) throw new Error(json?.error || 'No se pudo cargar el calendario.')
        if (!cancelled) setData(json as Response)
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'No se pudo cargar el calendario.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [password, range, reloadKey])

  const view = useMemo(() => {
    if (!data) return null
    const months = buildMonths(data.from, data.to, data.counts)
    const days = Math.round((toTime(data.to) - toTime(data.from)) / DAY_MS) + 1
    const max = Math.max(1, ...Object.values(data.counts))
    let peak: { date: string; count: number } | null = null
    for (const [date, count] of Object.entries(data.counts)) if (!peak || count > peak.count) peak = { date, count }
    return { months, days, max, peak, average: data.total / days, monthMax: Math.max(1, ...months.map((m) => m.total)) }
  }, [data])

  if (error) return <p className="mt-4 text-sm text-destructive">{error}</p>
  if (loading && !data) return <p className="mt-4 text-sm text-muted-foreground">Cargando calendario...</p>
  if (!data || !view) return null

  return (
    <div className={`rounded-2xl border border-border bg-card p-5 ${loading ? 'opacity-60' : ''}`}>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-base font-bold">{TITLES[range]}</h3>
        <span className="text-sm text-muted-foreground">{data.total} visitas</span>
      </div>

      {data.total === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">Todavía no hay visitas registradas en este periodo.</p>
      ) : (
        <>
          <p className="mt-3 text-sm">
            {view.peak && (
              <>
                <span className="text-muted-foreground">Día con más visitas: </span>
                <span className="font-semibold">{dayLabel(view.peak.date)}</span>
                <span className="text-muted-foreground"> ({view.peak.count}) · </span>
              </>
            )}
            <span className="text-muted-foreground">Media: </span>
            <span className="font-semibold">
              {view.average.toLocaleString('es-ES', { maximumFractionDigits: 1 })}
            </span>
            <span className="text-muted-foreground"> visitas al día</span>
          </p>

          {range === 'all' && view.months.length > 1 && (
            <>
              <p className="mt-4 text-xs font-medium text-muted-foreground">Visitas por mes</p>
              <div className="mt-2 overflow-x-auto">
                <div className="flex min-w-full items-end gap-[6px]" style={{ minWidth: `${view.months.length * 34}px` }}>
                  {view.months.map((m) => (
                    <div key={m.key} className="flex flex-1 flex-col items-center" title={`${m.label} · ${m.total} visitas`}>
                      <span className="text-[10px] tabular-nums text-muted-foreground">{m.total}</span>
                      <div className="flex h-24 w-full flex-col justify-end">
                        <div
                          className="w-full rounded-t bg-[var(--gold)]"
                          style={{
                            height: m.total > 0 ? `${Math.max(4, Math.round((m.total / view.monthMax) * 100))}%` : '2px',
                            opacity: m.total > 0 ? 1 : 0.25,
                          }}
                        />
                      </div>
                      <span className="mt-1 whitespace-nowrap text-[10px] text-muted-foreground">{m.short}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[...view.months].reverse().map((m) => (
              <div key={m.key}>
                <div className="flex items-baseline justify-between gap-2">
                  <h4 className="text-sm font-semibold capitalize">{m.label}</h4>
                  <span className="text-xs tabular-nums text-muted-foreground">{m.total}</span>
                </div>
                <table className="mt-1 w-full table-fixed border-separate border-spacing-[2px] text-[10px] tabular-nums">
                  <caption className="sr-only">{m.label}: número de visitas por día</caption>
                  <thead>
                    <tr>
                      {WEEKDAYS.map((w) => (
                        <th key={w} scope="col" className="text-center font-normal text-muted-foreground">
                          {w}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {m.weeks.map((week, i) => (
                      <tr key={i}>
                        {week.map((cell, j) =>
                          cell ? (
                            <td
                              key={j}
                              title={`${dayLabel(cell.date)} · ${cell.n} ${cell.n === 1 ? 'visita' : 'visitas'}`}
                              className="relative h-9 rounded-sm text-center text-xs font-semibold"
                              style={{
                                backgroundColor:
                                  cell.n > 0
                                    ? `color-mix(in srgb, var(--gold) ${Math.round(20 + (cell.n / view.max) * 80)}%, transparent)`
                                    : 'var(--muted)',
                              }}
                            >
                              <span className="absolute left-1 top-0.5 text-[8px] font-normal leading-none opacity-60">
                                {cell.day}
                              </span>
                              {cell.n > 0 ? cell.n : ''}
                            </td>
                          ) : (
                            <td key={j} className="h-9" />
                          ),
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>

          <p className="mt-4 text-xs text-muted-foreground">
            Cada casilla es un día (hora de Madrid); el número pequeño es el día del mes y cuanto más oscura, más visitas.
            {range === 'all' &&
              ' El historial guarda solo el total de cada día, sin la hora y sin caducidad, hasta que reinicies el recuento.'}
          </p>
        </>
      )}
    </div>
  )
}
