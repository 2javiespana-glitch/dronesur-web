import type { Lang, Localized } from '@/lib/content'
import { CITIES } from '@/lib/cities'

// Textos y fotos que se editan desde el panel de admin (ver components/content-panel.tsx):
// - el eslogan del carrusel y su música
// - la sección "Sobre Dronesur"
// - la sección "Sobre el piloto"
// - la banda dorada de garantía (título, texto y condiciones)
// - el texto de cada página de ciudad (dronesur.es/dron/<ciudad>)
// Todo lo que esté vacío ('') significa "usa lo de siempre" (o no muestres nada).

export type SiteContent = {
  // Eslogan grande del carrusel (por defecto «Elevamos la imagen de tu proyecto»). Vacío = el de siempre.
  hero: { title: Localized }
  music: { url: string }
  about: { image: string; p1: Localized; p2: Localized }
  // `hours` = horas de vuelo (0 = sin dato). `showHours` = casilla del admin para mostrar u ocultar el contador.
  pilot: { name: string; image: string; text: Localized; hours: number; showHours: boolean }
  // Banda dorada de garantía. Título y texto vacíos = se usan los de siempre. `note` = condiciones en letra
  // pequeña: solo se muestran si las escribes.
  guarantee: { title: Localized; text: Localized; note: Localized }
  // Texto de cada página de ciudad, por "slug" (ej. { granada: '...' }). Sin texto = la página no existe.
  cities: Record<string, string>
}

export const EMPTY_CONTENT: SiteContent = {
  hero: { title: { es: '', en: '' } },
  music: { url: '' },
  about: { image: '', p1: { es: '', en: '' }, p2: { es: '', en: '' } },
  pilot: { name: '', image: '', text: { es: '', en: '' }, hours: 0, showHours: true },
  guarantee: { title: { es: '', en: '' }, text: { es: '', en: '' }, note: { es: '', en: '' } },
  cities: {},
}

function str(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

// Solo se admiten direcciones https:// (las de Cloudinary lo son).
function url(value: unknown): string {
  const s = str(value, 600)
  return s.startsWith('https://') ? s : ''
}

// Número entero entre 0 y `max` (si llega algo que no es un número, 0).
function count(value: unknown, max: number): number {
  const n = typeof value === 'number' ? value : typeof value === 'string' ? Number(value.trim()) : NaN
  return Number.isFinite(n) ? Math.min(max, Math.max(0, Math.round(n))) : 0
}

function loc(value: unknown, max: number): Localized {
  const o = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>
  return { es: str(o.es, max), en: str(o.en, max) }
}

// Limpia y completa lo que llegue (de la base de datos o del panel de admin):
// recorta longitudes, descarta enlaces raros y rellena lo que falte.
export function normalizeContent(raw: unknown): SiteContent {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const section = (key: string) =>
    (r[key] && typeof r[key] === 'object' ? r[key] : {}) as Record<string, unknown>
  const hero = section('hero')
  const music = section('music')
  const about = section('about')
  const pilot = section('pilot')
  const guarantee = section('guarantee')
  const citiesRaw = section('cities')
  const cities: Record<string, string> = {}
  for (const city of CITIES) {
    const text = str(citiesRaw[city.slug], 3000)
    if (text) cities[city.slug] = text
  }
  return {
    hero: { title: loc(hero.title, 120) },
    music: { url: url(music.url) },
    about: { image: url(about.image), p1: loc(about.p1, 1200), p2: loc(about.p2, 1200) },
    pilot: {
      name: str(pilot.name, 80),
      image: url(pilot.image),
      text: loc(pilot.text, 2000),
      hours: count(pilot.hours, 99999),
      showHours: pilot.showHours !== false, // si nunca se ha tocado, está activado (solo se ve si hay horas escritas)
    },
    guarantee: { title: loc(guarantee.title, 80), text: loc(guarantee.text, 200), note: loc(guarantee.note, 500) },
    cities,
  }
}

// Texto en el idioma del visitante; si falta, el español; si tampoco hay, cadena vacía.
export function localizedOr(custom: Localized, lang: Lang): string {
  return (custom[lang] || custom.es || '').trim()
}

// Pide a Cloudinary una versión más ligera de la foto (más rápida de cargar).
export function optimizeImage(imageUrl: string, width: number): string {
  if (!imageUrl.includes('res.cloudinary.com/') || !imageUrl.includes('/image/upload/')) return imageUrl
  if (/\/image\/upload\/[a-z]+_/.test(imageUrl)) return imageUrl
  return imageUrl.replace('/image/upload/', `/image/upload/c_limit,w_${width},q_auto,f_auto/`)
}
