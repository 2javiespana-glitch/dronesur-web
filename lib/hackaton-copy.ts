import { translate, type Category, type Lang, type Localized } from '@/lib/content'
import type { SiteId } from '@/lib/site-scope'

// ---------------------------------------------------------------------------
// Todo lo que cambia en /hackaton respecto a la web de Dronesur está en ESTE archivo:
//   1. Los datos de contacto (WhatsApp, correo, Instagram) → HACKATON_CONTACT
//   2. Los textos de la web («Servicios» pasa a «Packs», titulares, formulario...) → HACKATON_T
//   3. Los packs de ejemplo con los que empieza (hasta que crees los tuyos en /hackaton/admin) → HACKATON_PACKS
//   4. Las palabras del panel de admin («categoría» pasa a «pack») → packify()
// Los textos que no estén aquí se quedan como en la web de Dronesur.
// ---------------------------------------------------------------------------

// 1. CONTACTO. Rellénalo con los datos de tu agencia. Mientras esté vacío, ninguna solicitud de /hackaton llega a tu
//    WhatsApp ni a tu correo de Dronesur (el botón de WhatsApp abre el selector de contactos) y no sale Instagram.
export const HACKATON_CONTACT = {
  name: 'Agencia de viajes',
  whatsapp: '', // con prefijo internacional, sin «+» ni espacios. Ej.: '34600000000'
  email: '',
  instagram: '', // sin la @. Ej.: 'miagencia'
  instagramUrl: '', // Ej.: 'https://instagram.com/miagencia'
}

export type SiteContact = typeof HACKATON_CONTACT

// 2. TEXTOS. Solo se cambian los que hablan de «servicios», de drones o de presupuestos; el resto se queda igual.
export const HACKATON_T: Record<string, Localized> = {
  'nav.services': { es: 'Packs', en: 'Packs' },

  'hero.title': { es: 'Tu próximo viaje, sin complicaciones', en: 'Your next trip, hassle-free' },
  'hero.subtitle': { es: 'Packs de viaje a medida para cada plan', en: 'Tailor-made travel packs for every plan' },
  'hero.services': { es: 'Ver packs', en: 'See packs' },

  'cat.title': { es: 'Nuestros Packs', en: 'Our Packs' },
  'cat.subtitle': { es: 'Elige el pack que mejor encaja con tu viaje.', en: 'Pick the pack that best fits your trip.' },
  'cat.view': { es: 'Ver pack', en: 'View pack' },
  'cat.back': { es: 'Volver a packs', en: 'Back to packs' },
  'cat.custom.badge': { es: 'Haznos una propuesta', en: 'Make us a proposal' },
  'cat.custom.title': { es: '¿No encuentras tu viaje?', en: 'Can’t find your trip?' },
  'cat.custom.text': {
    es: 'Cuéntanos a dónde quieres ir y preparamos un pack a medida para ti.',
    en: 'Tell us where you want to go and we’ll prepare a tailor-made pack for you.',
  },
  'cat.custom.cta': { es: 'Haznos tu propuesta', en: 'Send us your proposal' },
  'cat.gallery': { es: 'Galería del pack', en: 'Pack gallery' },

  'reviews.title': { es: 'Opiniones de Viajeros', en: 'Traveller Reviews' },
  'reviews.subtitle': { es: 'La experiencia de quienes ya han viajado con nosotros', en: 'The experience of those who have already travelled with us' },

  'contact.subtitle': { es: '¿Listo para tu próximo viaje? Pide tu presupuesto sin compromiso', en: 'Ready for your next trip? Request a no-obligation quote' },
  'footer.tagline': { es: 'Viajes a medida para cada plan', en: 'Tailor-made trips for every plan' },

  'wa.intro': {
    es: 'Cuéntanos qué viaje tienes en mente y te preparamos un presupuesto a medida',
    en: 'Tell us what trip you have in mind and we will prepare a custom quote',
  },
  'wa.service': { es: 'Pack de interés', en: 'Pack of interest' },
  'wa.location': { es: 'Destino', en: 'Destination' },
  'wa.details': { es: 'Detalles del viaje', en: 'Trip details' },
  'wa.selectPlaceholder': { es: 'Selecciona un pack', en: 'Select a pack' },
}

// Qué secciones de la portada se ven al principio en /hackaton (luego se cambian en /hackaton/admin → «Qué se ve en la web»).
// Las que hablan de drones (cobertura, garantía legal, sobre nosotros, sobre el piloto) empiezan ocultas.
export const HACKATON_SECTION_DEFAULTS = {
  promo: false,
  coverage: false,
  guarantee: false,
  reviews: true,
  legal: false,
  about: false,
  pilot: false,
}

// Igual que translate(), pero en /hackaton usa antes los textos de HACKATON_T.
export function translateFor(site: SiteId, key: string, lang: Lang): string {
  if (site === 'hackaton') {
    const own = HACKATON_T[key]
    if (own) return own[lang]
  }
  return translate(key, lang)
}

// 3. PACKS DE EJEMPLO. Son los que se ven hasta que guardes los tuyos desde /hackaton/admin (entonces dejan de salir).
const sample = (slug: string, es: string, en: string, shortEs: string, shortEn: string, price: Localized): Category => ({
  slug,
  image: '/placeholder.jpg',
  gallery: ['/placeholder.jpg'],
  price,
  title: { es, en },
  short: { es: shortEs, en: shortEn },
  description: { es: shortEs, en: shortEn },
})

export const HACKATON_PACKS: Category[] = [
  sample('escapada', 'Pack Escapada', 'Getaway Pack', 'Un fin de semana para desconectar: alojamiento, transporte y actividades incluidas', 'A weekend to unwind: accommodation, transport and activities included', {
    es: 'desde 199 €',
    en: 'from €199',
  }),
  sample('aventura', 'Pack Aventura', 'Adventure Pack', 'Naturaleza, deporte y experiencias al aire libre con guía local', 'Nature, sport and outdoor experiences with a local guide', {
    es: 'desde 349 €',
    en: 'from €349',
  }),
  sample('familiar', 'Pack Familiar', 'Family Pack', 'Viajes pensados para ir con niños: ritmo tranquilo, planes para todas las edades', 'Trips designed for kids: relaxed pace, plans for all ages', {
    es: 'desde 499 €',
    en: 'from €499',
  }),
]

// 4. PALABRAS DEL ADMIN. El panel de admin habla de «categorías»; en /hackaton se llaman «packs».
// Las frases más largas van primero para que el artículo concuerde («una categoría» → «un pack»).
const PACKIFY: [RegExp, string][] = [
  [/Nueva categoría/g, 'Nuevo pack'],
  [/Crear categoría/g, 'Crear pack'],
  [/Categoría a la que/g, 'Pack al que'],
  [/a qué categoría/g, 'a qué pack'],
  [/Textos de la categoría/g, 'Textos del pack'],
  [/dentro de la categoría/g, 'dentro del pack'],
  [/de la categoría/g, 'del pack'],
  [/de una categoría/g, 'de un pack'],
  [/esta categoría/g, 'este pack'],
  [/una categoría/g, 'un pack'],
  [/la categoría/g, 'el pack'],
  [/Categorías/g, 'Packs'],
  [/categorías/g, 'packs'],
  [/Categoría/g, 'Pack'],
  [/categoría/g, 'pack'],
]

export function packify(text: string): string {
  return PACKIFY.reduce((out, [from, to]) => out.replace(from, to), text)
}
