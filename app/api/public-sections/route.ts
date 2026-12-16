import { NextResponse } from 'next/server'
import { readJSONPublic } from '@/lib/kv'
import { cleanEndsAt, promoExpired } from '@/lib/promo-expiry'

// Qué secciones de la web están visibles (las casillas de "Qué se ve en la web" del admin).
// Lo usa la cabecera para ocultar enlaces del menú. Solo devuelve sí/no de cada sección (nada
// privado) y la respuesta se guarda 1 minuto, así que no se consulta la base de datos en cada visita.
// (El admin sigue usando /api/settings, que está siempre al día.)

export const dynamic = 'force-dynamic'

const SECTIONS = ['promo', 'coverage', 'guarantee', 'reviews', 'legal', 'about', 'pilot'] as const

export async function GET(req: Request) {
  let saved: Record<string, unknown> = {}
  try {
    saved = await readJSONPublic<Record<string, unknown>>('dronesur:settings', {})
  } catch {
    // Sin base de datos, todas las secciones visibles (lo normal).
  }

  const out: Record<string, boolean | number | null> = {}
  for (const key of SECTIONS) out[key] = typeof saved[key] === 'boolean' ? (saved[key] as boolean) : true

  // La oferta solo sale en la cara elegida en el admin (?face=ual o ?face=main; por defecto, la web principal).
  const face = new URL(req.url).searchParams.get('face') === 'ual' ? 'ual' : 'main'
  const promoWhere = saved.promoWhere === 'main' ? 'main' : 'ual'
  const endsAt = cleanEndsAt(saved.promoEndsAt)
  // Si la oferta ya ha caducado, no sale. Si tiene fecha de fin, se manda para que la cabecera la oculte a la hora justa.
  out.promo = promoWhere === face && saved.promoOn !== false && !promoExpired(endsAt)
  // Enlace «Admin» del pie de la web: apagado salvo que lo actives en el admin.
  out.adminLink = saved.adminLink === true
  out.promoEndsAt = endsAt

  return NextResponse.json(out, {
    headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' },
  })
}
