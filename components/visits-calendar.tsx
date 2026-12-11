'use client'

import { useEffect, useMemo, useState } from 'react'
import { dayLabel } from '@/components/hourly-stats'

// Calendario de visitas por DÍA (sin hora) para ver cómo varían a lo largo de 30 días, 90 días o todo el historial.
// Cada mes es un calendario grande con la semana empezando en lunes, y los meses van de dos en dos por fila, del más antiguo al más reciente. Los datos
// salen de /api/daily, que solo responde con la contraseña de admin. Cómo se guardan: lib/daily-stats.ts.

export type CalendarRange = '30' | '90' | 'all'

type Response = { range: CalendarRange; from: string; to: string; total: number; counts: Record<string, number> }
type Cell = { date: string; day: number; n: number; inRange: boolean }
type Month = { key: string; label: string; short: string; total: number; weeks: (Cell | null)[][] }

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
const DAY_MS = 24 * 60 * 60 * 1000

// Escala de color de las casillas con visitas: 1 visita = amarillo, el día con más visitas = rojo, pasando por naranja.
const SCALE: [number, number, number][] = [
  [250, 204, 21], // amarillo
  [249, 115, 22], // naranja
  [220, 38, 38], // rojo
]
const SCALE_CSS = `linear-gradient(to right, ${SCALE.map((c) => `rgb(${c[0]} ${c[1]} ${c[2]})`).join(', ')})`

function scaleColor(n: number, max: number): { bg: string; fg: string } {
  const t = max <= 1 ? 0 : Math.min(1, Math.max(0, (n - 1) / (max - 1)))
  const pos = t * (SCALE.length - 1)
  const i = Math.min(SCALE.length - 2, Math.floor(pos))
  const f = pos - i
  const from = SCALE[i]
  const to = SCALE[i + 1]
  const rgb = from.map((c, k) => Math.round(c + (to[k] - c) * f))
  // Texto oscuro sobre amarillo y naranja, blanco sobre el rojo.
  return { bg: `rgb(${rgb[0]} ${rgb[1]} ${rgb[2]})`, fg: t > 0.65 ? '#ffffff' : '#1c1917' }
}

// Las fechas «AAAA-MM-DD» se tratan como fecha pura (a mediodía UTC), sin zona horaria, para que nunca se corran un día.
const toTime = (date: string) => new Date(`${date}T12:00:00Z`).getTime()
const toDate = (time: number) => new Date(time).toISOString().slice(0, 10)
const mondayFirst = (date: string) => (new Date(toTime(date)).getUTCDay() + 6) % 7
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

function monthName(key: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat('es-ES', { ...options, timeZone: 'UTC' }).format(new Date(`${key}-01T12:00:00Z`))
}

function buildMonths(from: string, to: string, counts: Record<string, number>): Month[] {
  // Cada mes se muestra ENTERO (del 1 al último día), aunque el rango empiece o acabe a mitad de mes.
  // Los días fuera del rango (antes del inicio o futuros) salen atenuados y sin número de visitas.
  const months: Month[] = []
  const first = new Date(`${from.slice(0, 7)}-01T12:00:00Z`)
  const last = new Date(`${to.slice(0, 7)}-01T12:00:00Z`)
  for (let d = new Date(first); d <= last; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1, 12))) {
    const key = d.toISOString().slice(0, 7)
    const daysInMonth = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0, 12)).getUTCDate()
    const cells: Cell[] = Array.from({ length: daysInMonth }, (_, i) => {
      const date = `${key}-${String(i + 1).padStart(2, '0')}`
      const inRange = date >= from && date <= to
      return { date, day: i + 1, n: inRange ? (counts[date] ?? 0) : 0, inRange }
    })
    const flat: (Cell | null)[] = [...Array.from({ length: mondayFirst(cells[0].date) }, () => null), ...cells]
    while (flat.length % 7 !== 0) flat.push(null)
    const weeks = Array.from({ length: flat.length / 7 }, (_, w) => flat.slice(w * 7, w * 7 + 7))
    months.push({
      key,
      label: capitalize(monthName(key, { month: 'long', year: 'numeric' })),
      short: monthName(key, { month: 'short', year: '2-digit' }),
      total: cells.reduce((sum, c) => sum + c.n, 0),
      weeks,
    })
  }
  return months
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

          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-3.5 w-3.5 rounded-sm border border-neutral-300 bg-white" />
              Sin visitas
            </span>
            <span className="inline-flex items-center gap-1.5">
              Pocas
              <span className="inline-block h-3.5 w-28 rounded-sm" style={{ background: SCALE_CSS }} />
              Muchas
            </span>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-x-8 gap-y-8 md:grid-cols-2">
            {view.months.map((m) => (
              <div key={m.key} className="min-w-0">
                <div className="flex items-baseline justify-between gap-2">
                  <h4 className="text-base font-semibold">{m.label}</h4>
                  <span className="text-sm tabular-nums text-muted-foreground">
                    {m.total} {m.total === 1 ? 'visita' : 'visitas'}
                  </span>
                </div>
                <table className="mt-2 w-full table-fixed border-separate border-spacing-[4px] tabular-nums">
                  <caption className="sr-only">{m.label}: número de visitas por día</caption>
                  <thead>
                    <tr>
                      {WEEKDAYS.map((w) => (
                        <th key={w} scope="col" className="pb-1 text-center text-xs font-medium text-muted-foreground">
                          {w}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {m.weeks.map((week, i) => (
                      <tr key={i}>
                        {week.map((cell, j) => {
                          if (!cell) return <td key={j} className="h-10 sm:h-12" />
                          const color = cell.n > 0 ? scaleColor(cell.n, view.max) : null
                          if (!cell.inRange)
                            return (
                              <td
                                key={j}
                                title={`${dayLabel(cell.date)} · fuera del periodo`}
                                className="relative h-10 rounded-md border border-dashed border-neutral-500/40 sm:h-12"
                              >
                                <span className="absolute left-1.5 top-1 text-[11px] font-medium leading-none text-muted-foreground opacity-50">
                                  {cell.day}
                                </span>
                              </td>
                            )
                          return (
                            <td
                              key={j}
                              title={`${dayLabel(cell.date)} · ${cell.n} ${cell.n === 1 ? 'visita' : 'visitas'}`}
                              className={`relative h-10 rounded-md text-center align-middle text-base font-bold sm:h-12 sm:text-lg ${
                                color ? '' : 'border border-neutral-300'
                              }`}
                              style={{ backgroundColor: color ? color.bg : '#ffffff', color: color ? color.fg : '#52525b' }}
                            >
                              <span className="absolute left-1.5 top-1 text-[11px] font-medium leading-none opacity-70">
                                {cell.day}
                              </span>
                              {cell.n > 0 ? cell.n : ''}
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>

          <p className="mt-6 text-xs text-muted-foreground">
            Cada casilla es un día (hora de Madrid); el número pequeño es el día del mes. En blanco, sin visitas; con borde discontinuo, días fuera del periodo; de
            amarillo a rojo, cuantas más visitas.
            {range === 'all' &&
              ' El historial guarda solo el total de cada día, sin la hora y sin caducidad, hasta que reinicies el recuento.'}
          </p>
        </>
      )}
    </div>
  )
}
