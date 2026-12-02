import type { Lang } from '@/lib/content'
import { HACKATON_PREFIX } from '@/lib/site-scope'

// ---------- Las dos «caras» de la web ----------
// La web existe dos veces con los MISMOS datos (categorías, fotos, vídeos, reseñas...):
//   · la web principal:  /   /servicios/<categoría>   /en ...          → SIN la oferta de bienvenida
//   · la de la universidad: /ual   /ual/servicios/<categoría>   /ual/en ...  → CON la oferta
// Las páginas legales (/aviso-legal, /politica-de-privacidad, /politica-de-cookies) están en las dos.
// Estas funciones separan el «/ual» del resto de la dirección y lo vuelven a poner.

export const UAL_PREFIX = '/ual'

// ¿La dirección de la página actual es de la cara /ual?
export function isUalPath(pathname: string | null | undefined): boolean {
  return !!pathname && (pathname === UAL_PREFIX || pathname.startsWith(`${UAL_PREFIX}/`))
}

// Separa el «/ual» de una dirección o enlace:  '/ual' → '/'   '/ual/en#x' → '/en#x'   '/ual#x' → '/#x'
export function splitUal(path: string): { ual: boolean; rest: string } {
  if (path === UAL_PREFIX) return { ual: true, rest: '/' }
  const next = path.charAt(UAL_PREFIX.length)
  if (path.startsWith(UAL_PREFIX) && (next === '/' || next === '#' || next === '?')) {
    const rest = path.slice(UAL_PREFIX.length)
    return { ual: true, rest: rest.startsWith('/') ? rest : `/${rest}` }
  }
  return { ual: false, rest: path }
}

// Pone «/ual» delante de una dirección de la web:  '/' → '/ual'   '/#servicios' → '/ual#servicios'
export function joinUal(rest: string): string {
  if (rest === '/') return UAL_PREFIX
  if (rest.startsWith('/#') || rest.startsWith('/?')) return `${UAL_PREFIX}${rest.slice(1)}`
  return `${UAL_PREFIX}${rest}`
}

// Las páginas legales existen también dentro de /ual (/ual/aviso-legal...), para que quien las abre desde la cara con
// oferta no salte a la otra cara y vuelva a donde estaba. Son la misma página; solo cambia la dirección.
const LEGAL_PATHS = ['/aviso-legal', '/politica-de-privacidad', '/politica-de-cookies']
const isLegalPath = (rest: string) => LEGAL_PATHS.some((p) => rest === p || rest.startsWith(`${p}#`) || rest.startsWith(`${p}?`))

// Las páginas que existen en las dos caras (portada, servicios y páginas legales, en español e inglés). Las demás
// (ciudades, carteles...) son únicas y no llevan «/ual».
export function belongsToSite(rest: string): boolean {
  return (
    rest === '/' ||
    isLegalPath(rest) ||
    rest.startsWith('/#') ||
    rest.startsWith('/servicios/') ||
    rest === '/en' ||
    rest.startsWith('/en/') ||
    rest.startsWith('/en#')
  )
}

function viaUal(path: string, fn: (p: string) => string): string {
  const { ual, rest } = splitUal(path)
  const out = fn(rest)
  return ual ? joinUal(out) : out
}

// La web existe en dos idiomas, cada uno con su propia dirección:
//   español:  /                  /servicios/<categoría>
//   inglés:   /en                /en/services/<categoría>
// Las páginas legales, y las de ciudad, solo existen en español.

// Convierte una dirección en español a su equivalente en inglés (si no tiene, la deja igual).
function toEnglishBase(path: string): string {
  if (path === '/') return '/en'
  if (path.startsWith('/#')) return `/en${path.slice(1)}` // /#servicios -> /en#servicios
  const service = path.match(/^\/servicios\/([^/?#]+)$/)
  if (service) return `/en/services/${service[1]}`
  return path
}

// Lo contrario: de la dirección en inglés a la española.
function toSpanishBase(path: string): string {
  if (path === '/en') return '/'
  if (path.startsWith('/en#')) return `/${path.slice(3)}`
  const service = path.match(/^\/en\/services\/([^/?#]+)$/)
  if (service) return `/servicios/${service[1]}`
  return path
}

// Dirección equivalente de la página actual en el otro idioma.
// Devuelve null si esa página no tiene versión en el otro idioma (entonces solo cambia el texto).
function alternateBase(pathname: string, target: Lang): string | null {
  if (target === 'en') {
    if (pathname === '/' || /^\/servicios\/[^/]+$/.test(pathname)) return toEnglishPath(pathname)
    if (pathname.startsWith('/dron/')) return '/en' // las páginas de ciudad solo existen en español
    return null
  }
  if (pathname === '/en' || /^\/en\/services\/[^/]+$/.test(pathname)) return toSpanishPath(pathname)
  return null
}

// ---------- La cara /hackaton (otra web, con sus propios datos) ----------
// /hackaton es una web aparte (ver lib/site-scope.ts) con sus «packs» en lugar de servicios:
//   español:  /hackaton                /hackaton/packs/<pack>
//   inglés:   /hackaton/en             /hackaton/en/packs/<pack>
// Sus páginas legales también cuelgan de /hackaton. Estas funciones son las gemelas de las de /ual y no las tocan.

// Separa el «/hackaton» de una dirección:  '/hackaton' → '/'   '/hackaton/en#x' → '/en#x'
export function splitHackaton(path: string): { hackaton: boolean; rest: string } {
  if (path === HACKATON_PREFIX) return { hackaton: true, rest: '/' }
  const next = path.charAt(HACKATON_PREFIX.length)
  if (path.startsWith(HACKATON_PREFIX) && (next === '/' || next === '#' || next === '?')) {
    const rest = path.slice(HACKATON_PREFIX.length)
    return { hackaton: true, rest: rest.startsWith('/') ? rest : `/${rest}` }
  }
  return { hackaton: false, rest: path }
}

// Pone «/hackaton» delante:  '/' → '/hackaton'   '/#packs' → '/hackaton#packs'
export function joinHackaton(rest: string): string {
  if (rest === '/') return HACKATON_PREFIX
  if (rest.startsWith('/#') || rest.startsWith('/?')) return `${HACKATON_PREFIX}${rest.slice(1)}`
  return `${HACKATON_PREFIX}${rest}`
}

// Dirección de /hackaton para un enlace escrito «a la manera de siempre» (/servicios/x, /#servicios, /aviso-legal...).
// Los servicios pasan a ser packs (el ancla «#servicios» de la portada se conserva). Lo que no existe en /hackaton (ciudades, carteles...) se queda como está.
export function hackatonLocalePath(path: string, lang: Lang): string {
  const { hackaton, rest: given } = splitHackaton(path)
  if (hackaton) return path // ya es una dirección de /hackaton
  let rest = given.startsWith('/servicios/') ? `/packs/${given.slice('/servicios/'.length)}` : given
  const inSite = rest === '/' || rest.startsWith('/#') || rest.startsWith('/packs/') || isLegalPath(rest)
  if (!inSite) return path
  if (lang === 'en' && !isLegalPath(rest)) {
    if (rest === '/') rest = '/en'
    else if (rest.startsWith('/#')) rest = `/en${rest.slice(1)}`
    else if (rest.startsWith('/packs/')) rest = `/en/packs/${rest.slice('/packs/'.length)}`
  }
  return joinHackaton(rest)
}

// Dirección equivalente de la página actual de /hackaton en el otro idioma (null si no tiene).
function hackatonAlternate(rest: string, target: Lang): string | null {
  if (target === 'en') {
    if (rest === '/') return '/en'
    const pack = rest.match(/^\/packs\/([^/?#]+)$/)
    return pack ? `/en/packs/${pack[1]}` : null
  }
  if (rest === '/en') return '/'
  const pack = rest.match(/^\/en\/packs\/([^/?#]+)$/)
  return pack ? `/packs/${pack[1]}` : null
}

export function toEnglishPath(path: string): string {
  return viaUal(path, toEnglishBase)
}

export function toSpanishPath(path: string): string {
  return viaUal(path, toSpanishBase)
}

export function alternatePath(pathname: string, target: Lang): string | null {
  const face = splitHackaton(pathname)
  if (face.hackaton) {
    const out = hackatonAlternate(face.rest, target)
    return out ? joinHackaton(out) : null
  }
  const { ual, rest } = splitUal(pathname)
  const out = alternateBase(rest, target)
  return out && ual ? joinUal(out) : out
}
