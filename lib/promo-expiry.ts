// Fin programado de la oferta de bienvenida (se pone en el admin, apartado «Banner de bienvenida y descuento»).
// `promoEndsAt` es el momento exacto (en milisegundos) en que la oferta deja de verse. Sin fecha = no caduca.
// Este archivo no usa React, así que lo pueden usar tanto el servidor como el navegador.

export function promoExpired(endsAt: number | null | undefined, now: number = Date.now()): boolean {
  return typeof endsAt === 'number' && Number.isFinite(endsAt) && now >= endsAt
}

// Solo se aceptan fechas razonables (entre 2020 y 2100). Cualquier otra cosa se descarta.
export function cleanEndsAt(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  const min = Date.UTC(2020, 0, 1)
  const max = Date.UTC(2100, 0, 1)
  return value >= min && value <= max ? Math.round(value) : null
}

// Las fechas de la oferta se escriben y se muestran SIEMPRE en hora de España peninsular (Europe/Madrid),
// da igual desde dónde entres al admin. Se ajusta solo al horario de verano/invierno.
export const PROMO_TZ = 'Europe/Madrid'

function tzParts(ms: number) {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone: PROMO_TZ,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
  const o: Record<string, number> = {}
  for (const p of f.formatToParts(new Date(ms))) if (p.type !== 'literal') o[p.type] = Number(p.value)
  return o
}

// Diferencia (en ms) entre la hora de Madrid y la hora UTC en ese momento.
function madridOffset(ms: number): number {
  const p = tzParts(ms)
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000
}

// De milisegundos a «AAAA-MM-DDTHH:mm» en hora de Madrid (el formato del campo de fecha).
export function madridInputFromMs(ms: number | null | undefined): string {
  if (typeof ms !== 'number' || !Number.isFinite(ms)) return ''
  const p = tzParts(ms)
  const z = (n: number) => String(n).padStart(2, '0')
  return `${p.year}-${z(p.month)}-${z(p.day)}T${z(p.hour)}:${z(p.minute)}`
}

// Del campo de fecha («AAAA-MM-DDTHH:mm», hora de Madrid) a milisegundos. null si no es válido.
export function msFromMadridInput(value: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value)
  if (!m) return null
  const asUtc = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5])
  let guess = asUtc - madridOffset(asUtc)
  guess = asUtc - madridOffset(guess)
  return Number.isFinite(guess) ? guess : null
}
