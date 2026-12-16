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
