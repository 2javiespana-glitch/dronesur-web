// Tipos de las solicitudes de presupuesto guardadas (las usan la API y el panel del admin).

export type QuoteStatus = 'new' | 'contacted' | 'closed'

export type Quote = {
  id: string
  createdAt: number
  service: string
  location: string
  details: string
  contact: string // teléfono que dejó el cliente (en solicitudes antiguas podía ser un correo; puede ir vacío)
  discount: boolean // pidió el descuento de bienvenida
  lang: 'es' | 'en'
  // 'whatsapp' / 'email': solicitudes antiguas (el cliente escribía él). 'callback': «Te contactamos nosotros»,
  // el cliente deja su contacto y pulsa «Enviar».
  channel: 'whatsapp' | 'email' | 'callback'
  name?: string // nombre (obligatorio en 'callback')
  callTime?: string // hora que prefiere que le contactemos, escrita por él en texto libre (solo en 'callback')
  email?: string // correo opcional: SOLO como respaldo si el teléfono falla (solo en 'callback')
  contactVia?: 'call' | 'whatsapp' // cómo prefiere que le contactemos (solo en 'callback')
  needBy?: string // fecha aproximada en la que lo necesita, AAAA-MM-DD (opcional, solo en 'callback')
  extra?: string // «algo más que quieras añadir» (opcional, solo en 'callback')
  status: QuoteStatus
}

// Las solicitudes se guardan este tiempo y después se borran solas (lo hace /api/quotes).
export const QUOTE_RETENTION_DAYS = 365
export const QUOTE_RETENTION_MS = QUOTE_RETENTION_DAYS * 24 * 60 * 60 * 1000

// Provincias que se ofrecen en «Te contactamos nosotros». «Otro» abre un cuadro de texto para que el cliente diga de dónde es.
export const QUOTE_PROVINCES = [
  'Almería',
  'Cádiz',
  'Córdoba',
  'Granada',
  'Huelva',
  'Jaén',
  'Málaga',
  'Sevilla',
  'Murcia',
] as const

export const QUOTE_PROVINCE_OTHER = 'other'

// enabled = false: el formulario sigue abriendo WhatsApp/correo como siempre,
// pero no se guarda nada ni se avisa por Telegram.
export type QuotesConfig = { enabled: boolean }

export const DEFAULT_QUOTES_CONFIG: QuotesConfig = { enabled: true }

// Casilla del descuento de bienvenida que aparece en el formulario de presupuesto.
// Se controla desde el admin (apartado «Casilla de descuento del formulario»).
// - enabled: false = la casilla no se muestra y nunca se pide descuento en el mensaje
// - label*: texto de la casilla. En blanco = el texto de siempre (el de lib/content.ts, clave wa.discount)
// - message*: frase que se añade al mensaje de WhatsApp/correo. En blanco = la de siempre
export type QuoteDiscount = {
  enabled: boolean
  labelEs: string
  labelEn: string
  messageEs: string
  messageEn: string
}

export const DEFAULT_QUOTE_DISCOUNT: QuoteDiscount = {
  enabled: true,
  labelEs: '',
  labelEn: '',
  messageEs: '',
  messageEn: '',
}

// Frases de siempre, que se usan mientras el admin no escriba otras.
export const FALLBACK_DISCOUNT_MESSAGE = {
  es: 'Solicito aplicar el 15% de descuento de bienvenida (nuevo cliente).',
  en: 'I request the 15% welcome discount (new client).',
}

// Limpia lo que llegue (de la base de datos, del admin o de una petición a mano):
// solo se aceptan los campos conocidos, con su tipo y una longitud razonable.
export function normalizeQuoteDiscount(raw: unknown): QuoteDiscount {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const str = (v: unknown) => (typeof v === 'string' ? v.slice(0, 200) : '')
  return {
    enabled: typeof r.enabled === 'boolean' ? r.enabled : DEFAULT_QUOTE_DISCOUNT.enabled,
    labelEs: str(r.labelEs),
    labelEn: str(r.labelEn),
    messageEs: str(r.messageEs),
    messageEn: str(r.messageEn),
  }
}
