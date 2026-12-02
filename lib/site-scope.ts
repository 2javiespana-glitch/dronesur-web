// ---------- Dos webs, dos espacios de datos ----------
// Esta misma web alberga dos proyectos que NO comparten datos:
//   · 'main'     → dronesur.es y dronesur.es/ual   (claves de siempre: «dronesur:media», «dronesur:categories»...)
//   · 'hackaton' → dronesur.es/hackaton            (claves propias: «hackaton:media», «hackaton:categories»...)
//
// Lo que subas en /hackaton/admin (packs, fotos, vídeos, álbumes, reseñas, solicitudes, visitas...) se guarda con
// el prefijo «hackaton:» y por eso nunca aparece en dronesur.es ni en /ual, y al revés.
//
// Para 'main' la clave NO cambia ni una letra: la web de siempre funciona exactamente igual que antes.

export type SiteId = 'main' | 'hackaton'

export const HACKATON_PREFIX = '/hackaton'

// Parámetro que el navegador añade a las llamadas /api cuando se está en /hackaton (ver components/site-fetch-scope.tsx).
// Va en la dirección (y no en una cabecera) para que ninguna caché mezcle las respuestas de una web con las de la otra.
export const SITE_PARAM = 'site'

// ¿La dirección de la página actual es de /hackaton?
export function isHackatonPath(pathname: string | null | undefined): boolean {
  return !!pathname && (pathname === HACKATON_PREFIX || pathname.startsWith(`${HACKATON_PREFIX}/`))
}

// De qué web es una petición a /api. Cualquier cosa distinta de «hackaton» es la web de siempre.
export function siteOfRequest(req: Request): SiteId {
  try {
    return new URL(req.url).searchParams.get(SITE_PARAM) === 'hackaton' ? 'hackaton' : 'main'
  } catch {
    return 'main'
  }
}

const MAIN_PREFIX = 'dronesur:'
const HACKATON_KEY_PREFIX = 'hackaton:'

// La clave de la base de datos para cada web:  skey('hackaton', 'dronesur:media') → 'hackaton:media'
//                                               skey('main',     'dronesur:media') → 'dronesur:media'
export function skey(site: SiteId, key: string): string {
  if (site === 'main') return key
  return key.startsWith(MAIN_PREFIX) ? `${HACKATON_KEY_PREFIX}${key.slice(MAIN_PREFIX.length)}` : `${HACKATON_KEY_PREFIX}${key}`
}

// Todas las webs, para lo que tiene que mirar en las dos (por ejemplo, saber qué archivos de Cloudinary se usan).
export const ALL_SITES: SiteId[] = ['main', 'hackaton']
