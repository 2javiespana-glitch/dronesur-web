'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { HourlyStats } from '@/components/hourly-stats'
import { VisitsCalendar, type CalendarRange } from '@/components/visits-calendar'

// Panel del admin: visitas a la web por provincia y últimas visitas.
// Habla con /api/visits, que solo responde con la contraseña de admin.

type Visit = { t: number; province: string; city: string; device: string; path: string; from: string; ref?: string }
type Data = {
  total: number
  totals: { province: string; visits: number }[]
  refs?: { ref: string; visits: number }[]
  byDay: { date: string; total: number }[]
  recent: Visit[]
}

const primaryButton =
  'inline-flex items-center justify-center rounded-lg bg-[var(--gold)] px-3.5 py-1.5 text-xs font-semibold text-[var(--gold-foreground)] transition hover:bg-[var(--gold-soft)] disabled:opacity-60'
const secondaryButton =
  'inline-flex items-center justify-center rounded-lg border border-border px-3 py-1.5 text-xs font-semibold transition hover:bg-muted disabled:opacity-60'

// Últimas visitas: se ven 5 y, con «Ver más», se van sumando de 20 en 20 hasta donde llega el registro (1 año).
const RECENT_FIRST = 5
const RECENT_STEP = 20

// Un solo selector de periodo para todo el apartado: provincias, horas o calendario, carteles y últimas visitas.
type View = 'hours' | CalendarRange
const VIEWS: { id: View; label: string }[] = [
  { id: 'hours', label: '7d (horas)' },
  { id: '30', label: '30d' },
  { id: '90', label: '90d' },
  { id: 'all', label: 'Historial' },
]

// Días que pide cada vista. En «Historial», provincias y carteles llegan hasta donde se guardan (unos 13 meses).
const DAYS: Record<View, number> = { hours: 7, '30': 30, '90': 90, all: 400 }

// Fecha en Madrid (AAAA-MM-DD), para saber si una visita entra en el periodo.
const madridDate = (t: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date(t))

function formatTime(ts: number) {
  return new Intl.DateTimeFormat('es-ES', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Europe/Madrid',
  }).format(new Date(ts))
}

export function VisitsPanel({ password }: { password: string }) {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [tick, setTick] = useState(0) // sube al pulsar «Actualizar» o reiniciar, para que las horas se recarguen también
  const [view, setView] = useState<View>('hours') // por defecto los últimos 7 días, para no saturar el panel
  const days = DAYS[view]
  const request = useRef(0) // si cambias de periodo rápido, solo vale la última respuesta
  // «Ver más» de las últimas visitas: el registro completo se pide solo la primera vez que se pulsa.
  const [history, setHistory] = useState<Visit[] | null>(null)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState('')
  const [shown, setShown] = useState(RECENT_FIRST)

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true)
    setHistoryError('')
    try {
      const res = await fetch('/api/visits?history=1', {
        cache: 'no-store',
        headers: { 'x-admin-password': password },
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(json?.error || 'No se pudo cargar el historial de visitas.')
      setHistory(Array.isArray(json?.visits) ? (json.visits as Visit[]) : [])
    } catch (e) {
      setHistoryError(e instanceof Error ? e.message : 'No se pudo cargar el historial de visitas.')
    } finally {
      setHistoryLoading(false)
    }
  }, [password])

  const showMore = async () => {
    if (!history) await loadHistory()
    setShown((n) => n + RECENT_STEP)
  }

  const load = useCallback(async () => {
    const id = ++request.current
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/visits?days=${days}`, {
        cache: 'no-store',
        headers: { 'x-admin-password': password },
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(json?.error || 'No se pudieron cargar las visitas.')
      if (id === request.current) setData(json as Data)
    } catch (e) {
      if (id === request.current) setError(e instanceof Error ? e.message : 'No se pudieron cargar las visitas.')
    } finally {
      if (id === request.current) setLoading(false)
    }
  }, [days, password])

  useEffect(() => {
    void load()
  }, [load])

  const reset = async () => {
    if (
      !window.confirm(
        '¿Poner a 0 el recuento de visitas de la web?\n\nSe borran las visitas por provincia, las últimas visitas, las visitas que trajeron los carteles, las horas y TODO el historial por días. No se puede deshacer.',
      )
    )
      return
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/visits', { method: 'DELETE', headers: { 'x-admin-password': password } })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(json?.error || 'No se pudo reiniciar el recuento.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo reiniciar el recuento.')
    }
    setHistory(null)
    setShown(RECENT_FIRST)
    setTick((t) => t + 1)
    await load()
  }

  // Lista que se enseña: al principio las 5 de siempre; tras «Ver más», el registro completo.
  const since = madridDate(Date.now() - (days - 1) * 24 * 60 * 60 * 1000)
  const visitsList = (history ?? data?.recent ?? []).filter((v) => madridDate(v.t) >= since)
  const visibleVisits = visitsList.slice(0, shown)
  const hasMore = history ? shown < visitsList.length : true

  const max = data?.totals[0]?.visits || 1
  const refMax = data?.refs?.[0]?.visits || 1

  return (
    <div className="mt-6 space-y-6">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Periodo de las visitas">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            type="button"
            aria-pressed={view === v.id}
            onClick={() => {
              setView(v.id)
              setShown(RECENT_FIRST)
            }}
            className={view === v.id ? primaryButton : secondaryButton}
          >
            {v.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            setTick((t) => t + 1)
            void load()
          }}
          disabled={loading}
          className={secondaryButton}
        >
          Actualizar
        </button>
        <button type="button" onClick={() => void reset()} disabled={loading} className={`${secondaryButton} ml-auto`}>
          Reiniciar recuento
        </button>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-base font-bold">Visitas por provincia</h3>
          <span className="text-sm text-muted-foreground">
            {loading ? 'Cargando...' : `${data?.total ?? 0} visitas`}
          </span>
        </div>

        {!loading && data && data.totals.length === 0 && (
          <p className="mt-4 text-sm text-muted-foreground">Todavía no hay visitas registradas en este periodo.</p>
        )}

        <ul className="mt-4 space-y-2">
          {data?.totals.map((row) => (
            <li key={row.province} className="text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium">{row.province}</span>
                <span className="tabular-nums text-muted-foreground">{row.visits}</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-[var(--gold)]"
                  style={{ width: `${Math.max(3, Math.round((row.visits / max) * 100))}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div>
        {view === 'hours' ? (
          <HourlyStats password={password} kind="web" days={7} reloadKey={tick} />
        ) : (
          <VisitsCalendar password={password} range={view} reloadKey={tick} />
        )}
      </div>

      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-base font-bold">Visitas por cartel o enlace</h3>
          <span className="text-sm text-muted-foreground">
            {loading ? 'Cargando...' : `${data?.refs?.reduce((s, r) => s + r.visits, 0) ?? 0} visitas`}
          </span>
        </div>

        {!loading && (!data?.refs || data.refs.length === 0) && (
          <p className="mt-4 text-sm text-muted-foreground">
            Aquí verás qué cartel, tarjeta o QR te trae visitas. Pon en cada uno un enlace con su nombre, por ejemplo{' '}
            <span className="font-mono text-foreground">dronesur.es/?ref=cartel-1</span>. Todavía no ha entrado nadie por
            uno de ellos en este periodo.
          </p>
        )}

        <ul className="mt-4 space-y-2">
          {data?.refs?.map((row) => (
            <li key={row.ref} className="text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono font-medium">{row.ref}</span>
                <span className="tabular-nums text-muted-foreground">{row.visits}</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-[var(--gold)]"
                  style={{ width: `${Math.max(3, Math.round((row.visits / refMax) * 100))}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-2xl border border-border bg-card p-5">
        <h3 className="text-base font-bold">Últimas visitas</h3>
        {!loading && data && visitsList.length === 0 && (
          <p className="mt-4 text-sm text-muted-foreground">Sin visitas recientes.</p>
        )}
        <ul className="mt-4 divide-y divide-border">
          {visibleVisits.map((v, i) => (
            <li key={`${v.t}-${i}`} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 text-sm">
              <span className="font-medium">
                {v.province}
                {v.city ? <span className="font-normal text-muted-foreground"> · {v.city}</span> : null}
              </span>
              <span className="text-xs text-muted-foreground">
                {v.device}
                {v.ref ? ` · ref ${v.ref}` : ''}
                {v.from ? ` · desde ${v.from}` : ''}
                {v.path && v.path !== '/' ? ` · ${v.path}` : ''} · {formatTime(v.t)}
              </span>
            </li>
          ))}
        </ul>
        {historyError && <p className="mt-3 text-sm text-destructive">{historyError}</p>}
        {(hasMore || shown > RECENT_FIRST) && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {hasMore && (
              <button type="button" onClick={() => void showMore()} disabled={historyLoading} className={secondaryButton}>
                {historyLoading ? 'Cargando...' : 'Ver más'}
              </button>
            )}
            {shown > RECENT_FIRST && (
              <button type="button" onClick={() => setShown(RECENT_FIRST)} className={secondaryButton}>
                Ver menos
              </button>
            )}
            {history && (
              <span className="text-xs text-muted-foreground">
                Mostrando {visibleVisits.length} de {visitsList.length} en este periodo
              </span>
            )}
          </div>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        Solo cuenta a quien ha aceptado las cookies de estadísticas, así que son más visitas de las que aquí salen. La
        provincia se deduce de la IP y es orientativa: en móvil a veces sale otra provincia. Una misma persona cuenta
        una vez cada 30 minutos. No se guarda ninguna IP ni se puede saber quién es cada visita.
      </p>
    </div>
  )
}
