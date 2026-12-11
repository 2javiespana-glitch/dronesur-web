import { NextResponse } from 'next/server'
import { redis } from '@/lib/kv'
import { requireAdmin, serverError } from '@/lib/api'
import { madridDay } from '@/lib/campaign-links'
import { BACKFILL_DAYS, DAILY_KEY, DAILY_READY_KEY, VISITS_DAY_KEY } from '@/lib/daily-stats'

// Visitas por día (día de Madrid) para los calendarios del admin. Solo para el admin.
// - GET ?range=30    últimos 30 días
// - GET ?range=90    últimos 90 días
// - GET ?range=all   historial completo, desde la primera visita guardada
// Responde { range, from, to, total, counts } con «counts» = { 'AAAA-MM-DD': visitas } (solo los días con visitas).
// Lo dibuja components/visits-calendar.tsx. Qué se guarda y dónde: lib/daily-stats.ts.

export const dynamic = 'force-dynamic'

// Lee una lista plana [campo, valor, campo, valor...] (lo que devuelve HGETALL) como número por campo.
function flatToCounts(flat: unknown): Record<string, number> {
  const out: Record<string, number> = {}
  if (!Array.isArray(flat)) return out
  for (let k = 0; k + 1 < flat.length; k += 2) {
    const n = Number(flat[k + 1]) || 0
    if (n > 0) out[String(flat[k])] = n
  }
  return out
}

// La primera vez (y la primera tras reiniciar el recuento) rellena el historial con los contadores por día que ya
// existían, que guardan ~13 meses. Así el historial no empieza vacío. Es seguro repetirlo: solo escribe totales.
async function ensureBackfilled() {
  if (Number(await redis(['EXISTS', DAILY_READY_KEY])) === 1) return

  const dates = Array.from({ length: BACKFILL_DAYS }, (_, i) => madridDay(i))
  const totals: string[] = []
  for (let i = 0; i < dates.length; i += 50) {
    const chunk = dates.slice(i, i + 50)
    const flats = await Promise.all(chunk.map((d) => redis(['HGETALL', VISITS_DAY_KEY(d)])))
    flats.forEach((flat, j) => {
      const total = Object.values(flatToCounts(flat)).reduce((s, n) => s + n, 0)
      if (total > 0) totals.push(chunk[j], String(total))
    })
  }
  for (let i = 0; i < totals.length; i += 200) {
    await redis(['HSET', DAILY_KEY, ...totals.slice(i, i + 200)])
  }
  await redis(['SET', DAILY_READY_KEY, '1'])
}

export async function GET(req: Request) {
  const denied = await requireAdmin(req)
  if (denied) return denied

  const raw = new URL(req.url).searchParams.get('range')
  const range = raw === '90' ? '90' : raw === 'all' ? 'all' : '30'

  try {
    await ensureBackfilled()
    const all = flatToCounts(await redis(['HGETALL', DAILY_KEY]))

    const to = madridDay(0)
    const firstWithVisits = Object.keys(all).sort()[0]
    const from = range === 'all' ? (firstWithVisits && firstWithVisits < to ? firstWithVisits : to) : madridDay(Number(range) - 1)

    const counts: Record<string, number> = {}
    let total = 0
    for (const [date, n] of Object.entries(all)) {
      if (date < from || date > to) continue
      counts[date] = n
      total += n
    }
    return NextResponse.json({ range, from, to, total, counts }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (e) {
    return serverError(e)
  }
}
