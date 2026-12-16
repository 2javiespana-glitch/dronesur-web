import { NextResponse } from 'next/server'
import { createHash } from 'crypto'
import { readJSON, updateJSON, writeJSON, redis, clientHash } from '@/lib/kv'
import { fail, serverError, requireAdmin } from '@/lib/api'
import { notifyTelegram } from '@/lib/telegram'
import { SITE_URL } from '@/lib/seo'
import {
  DEFAULT_QUOTES_CONFIG,
  QUOTE_RETENTION_MS,
  type Quote,
  type QuoteStatus,
  type QuotesConfig,
} from '@/lib/quotes'

// Solicitudes de presupuesto.
// La opción «Te contactamos nosotros» del formulario guarda aquí la solicitud (nombre, teléfono, lugar, hora preferida,
// servicio, fecha aproximada y detalles) SOLO cuando el cliente pulsa «Enviar», y te llega un aviso por Telegram.
// La opción «Pide tu presupuesto» (WhatsApp / correo) no guarda nada: el cliente escribe él.
// Las solicitudes se guardan 12 meses (QUOTE_RETENTION_MS) y después se borran solas: en cada envío y cada vez que
// abres el panel de admin se descartan las que ya han caducado.
//
// - GET ?config=1  -> { enabled }  (público: el formulario lo usa para saber si avisa de que se guarda)
// - GET            -> { quotes, config }  (solo admin)
// - POST { action: 'submit', quote }               cualquier visitante (se guarda si está activado)
// - POST { action: 'setConfig', config }           admin: activar / desactivar la función
// - POST { action: 'status', id, status }          admin: nueva / contactada / cerrada
// - DELETE { id }                                  admin: borrar una solicitud

export const dynamic = 'force-dynamic'

const KEY = 'dronesur:quotes'
const CONFIG_KEY = 'dronesur:quotes:config'
const MAX_STORED = 500
const MAX_PER_HOUR = 30 // por conexión. Es generoso a propósito: en una universidad comparten la misma IP.
const STATUSES: QuoteStatus[] = ['new', 'contacted', 'closed']

async function readConfig(): Promise<QuotesConfig> {
  try {
    const stored = await readJSON<Partial<QuotesConfig> | null>(CONFIG_KEY, null)
    return { enabled: typeof stored?.enabled === 'boolean' ? stored.enabled : DEFAULT_QUOTES_CONFIG.enabled }
  } catch {
    return DEFAULT_QUOTES_CONFIG
  }
}

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

// ----- Filtro de avisos de Telegram -----
// La solicitud se guarda siempre (se ve en /admin), pero el aviso por Telegram solo se manda
// si hay un contacto válido o una solicitud con contenido real. Así una sola letra no te avisa.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function hasValidContact(c: string): boolean {
  if (EMAIL_RE.test(c)) return true
  return /^\+?[\d\s().-]+$/.test(c) && c.replace(/\D/g, '').length >= 9
}

// Teléfono (9 cifras o más). «Te contactamos nosotros» pide teléfono, no correo.
function isValidPhone(c: string): boolean {
  return /^\+?[\d\s().-]+$/.test(c) && c.replace(/\D/g, '').length >= 9
}

// Quita las solicitudes que ya han superado el plazo de conservación (12 meses).
function keepFresh(list: Quote[]): Quote[] {
  const limit = Date.now() - QUOTE_RETENTION_MS
  return list.filter((q) => q.createdAt > limit)
}

// Fecha aproximada AAAA-MM-DD válida, o vacío.
function dateOnly(value: unknown): string {
  const v = text(value, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return ''
  return Number.isNaN(Date.parse(`${v}T12:00:00Z`)) ? '' : v
}

function worthNotifying(q: Quote): boolean {
  if (hasValidContact(q.contact)) return true
  return !!q.service && q.location.length >= 3 && q.details.length >= 15
}

// Enlace de WhatsApp al número del cliente (wa.me necesita el número con prefijo de país y solo cifras).
// Si el número no trae prefijo y parece español (9 cifras empezando por 6, 7, 8 o 9), se le pone el 34.
// Lleva un saludo ya escrito, para que solo tengas que pulsar enviar.
function whatsappLink(phone: string, name: string, lang: 'es' | 'en'): string {
  const raw = phone.trim()
  let digits = raw.replace(/\D/g, '')
  if (raw.startsWith('+')) {
    // ya trae prefijo
  } else if (digits.startsWith('00')) {
    digits = digits.slice(2)
  } else if (/^[6789]\d{8}$/.test(digits)) {
    digits = `34${digits}`
  }
  const first = name.trim().split(/\s+/)[0] || ''
  const greeting =
    lang === 'en'
      ? `Hi${first ? ` ${first}` : ''}, this is Dronesur about your quote request.`
      : `Hola${first ? ` ${first}` : ''}, te escribimos de Dronesur por tu solicitud de presupuesto.`
  return `https://wa.me/${digits}?text=${encodeURIComponent(greeting)}`
}

// Datos técnicos para reconocer al visitante SIN guardar ni enviar su IP:
// zona aproximada (la da Vercel), tipo de dispositivo y un ID corto (huella de la conexión).
function visitorInfo(req: Request) {
  const h = req.headers
  let city = h.get('x-vercel-ip-city') || ''
  try {
    city = decodeURIComponent(city)
  } catch {
    // Se deja tal cual.
  }
  const region = h.get('x-vercel-ip-country-region') || ''
  const ua = h.get('user-agent') || ''
  return {
    place: [city, region].filter(Boolean).join(', ') || '—',
    device: /mobile|android|iphone/i.test(ua) ? 'móvil' : 'ordenador',
    id: clientHash(req).slice(0, 8), // mismo ID = misma conexión
  }
}

// Evita avisos repetidos del MISMO contacto durante 10 minutos (por si pulsa «Enviar» dos veces).
// Se usa solo para «Te contactamos nosotros»: si el cliente corrige un número y reenvía, el aviso nuevo sí llega.
async function firstCallbackRecently(contact: string): Promise<boolean> {
  try {
    const key = createHash('sha256').update(contact.toLowerCase().replace(/\s+/g, '')).digest('hex').slice(0, 24)
    const res = await redis(['SET', `dronesur:quotes:cb:${key}`, '1', 'EX', '600', 'NX'])
    return res === 'OK'
  } catch {
    return true
  }
}

// Evita avisos repetidos de la misma conexión durante 10 minutos.
async function firstNoticeRecently(req: Request): Promise<boolean> {
  try {
    const res = await redis(['SET', `dronesur:quotes:notified:${clientHash(req)}`, '1', 'EX', '600', 'NX'])
    return res === 'OK'
  } catch {
    return true // si falla la base de datos, mejor avisar que quedarse callado
  }
}

async function underRateLimit(req: Request): Promise<boolean> {
  const key = `dronesur:quotes:rl:${clientHash(req)}`
  await redis(['SET', key, '0', 'EX', '3600', 'NX'])
  return Number(await redis(['INCR', key])) <= MAX_PER_HOUR
}

// El mensaje que te llega por Telegram. Lleva lo que la persona escribió en el formulario
// y, aparte, zona aproximada, dispositivo e ID corto. Nunca su dirección IP.
function telegramText(q: Quote, req: Request): string {
  const v = visitorInfo(req)
  const when = new Intl.DateTimeFormat('es-ES', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Europe/Madrid',
  }).format(new Date(q.createdAt))
  if (q.channel === 'callback') {
    const needBy = q.needBy
      ? new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${q.needBy}T12:00:00Z`))
      : ''
    return (
      `📞 Quiere que le contactemos\n\n` +
      `Nombre: ${q.name || '—'}\n` +
      `Teléfono: ${q.contact}\n` +
      `Prefiere: ${q.contactVia === 'whatsapp' ? 'WhatsApp' : 'Llamada'}\n` +
      (q.contactVia === 'whatsapp' ? `Abrir WhatsApp: ${whatsappLink(q.contact, q.name ?? '', q.lang)}\n` : '') +
      `Mejor hora: ${q.callTime || 'sin preferencia'}\n` +
      `Correo (respaldo): ${q.email || '—'}\n\n` +
      `Lugar: ${q.location || '—'}\n` +
      `Servicio: ${q.service || '—'}\n` +
      `Para cuándo (aprox.): ${needBy || '—'}\n` +
      `Detalles: ${q.details || '—'}\n` +
      `Algo más: ${q.extra || '—'}\n` +
      `Descuento de bienvenida: ${q.discount ? 'sí' : 'no'}\n` +
      `Idioma: ${q.lang.toUpperCase()} · ${when}\n` +
      `Zona aprox.: ${v.place} · ${v.device}\n\n` +
      `Verlas todas en: ${SITE_URL}/admin`
    )
  }
  return (
    `Nueva solicitud de presupuesto\n` +
    `(puede que el cliente aún no haya enviado el mensaje por ${q.channel === 'email' ? 'correo' : 'WhatsApp'})\n\n` +
    `Servicio: ${q.service || '—'}\n` +
    `Zona: ${q.location || '—'}\n` +
    `Detalles: ${q.details || '—'}\n` +
    `Contacto: ${q.contact || 'no ha dejado ninguno'}\n` +
    `Descuento de bienvenida: ${q.discount ? 'sí' : 'no'}\n` +
    `Idioma: ${q.lang.toUpperCase()} · ${when}\n` +
    `Zona aprox.: ${v.place} · ${v.device} · ID ${v.id}\n\n` +
    `Verlas todas en: ${SITE_URL}/admin`
  )
}

export async function GET(req: Request) {
  const url = new URL(req.url)
  if (url.searchParams.get('config') === '1') {
    const config = await readConfig()
    return NextResponse.json({ enabled: config.enabled }, { headers: { 'Cache-Control': 'no-store' } })
  }

  const denied = await requireAdmin(req)
  if (denied) return denied
  try {
    let quotes = await readJSON<Quote[]>(KEY, [])
    // Borrado automático a los 12 meses: si hay alguna caducada, se elimina de la base de datos.
    if (keepFresh(quotes).length !== quotes.length) quotes = await updateJSON<Quote[]>(KEY, [], (list) => keepFresh(list))
    quotes.sort((a, b) => b.createdAt - a.createdAt)
    return NextResponse.json({ quotes, config: await readConfig() }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (e) {
    return serverError(e)
  }
}

export async function POST(req: Request) {
  let body: {
    action?: string
    quote?: Record<string, unknown>
    config?: Record<string, unknown>
    id?: string
    status?: string
  }
  try {
    body = await req.json()
  } catch {
    return fail('Petición no válida', 400)
  }

  // ----- Público: guardar una solicitud -----
  if (body.action === 'submit') {
    const input = body.quote ?? {}
    // Cuadro escondido en el formulario: una persona no lo ve ni lo rellena, un programa spam sí.
    if (text(input.website, 200)) return NextResponse.json({ ok: true, saved: false })

    try {
      const config = await readConfig()
      if (!config.enabled) return NextResponse.json({ ok: true, saved: false })

      const quote: Quote = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: Date.now(),
        service: text(input.service, 120),
        location: text(input.location, 120),
        details: text(input.details, 1000),
        contact: text(input.contact, 120),
        discount: input.discount === true,
        lang: input.lang === 'en' ? 'en' : 'es',
        channel: input.channel === 'callback' ? 'callback' : input.channel === 'email' ? 'email' : 'whatsapp',
        ...(input.channel === 'callback'
          ? {
              name: text(input.name, 80),
              callTime: text(input.callTime, 120),
              email: text(input.email, 120),
              contactVia: input.contactVia === 'whatsapp' ? ('whatsapp' as const) : ('call' as const),
              needBy: dateOnly(input.needBy),
              extra: text(input.extra, 1000),
            }
          : {}),
        status: 'new',
      }
      // «Te contactamos nosotros»: solo son obligatorios el nombre, el teléfono y el lugar. El correo es opcional.
      if (quote.channel === 'callback') {
        if ((quote.name ?? '').length < 2) return fail('Escribe tu nombre para poder contactarte.', 400)
        if (!isValidPhone(quote.contact)) return fail('Escribe un teléfono válido (9 cifras o más) para poder contactarte.', 400)
        if (quote.location.length < 2) return fail('Indica el lugar (provincia) donde lo necesitas.', 400)
        if (quote.email && !EMAIL_RE.test(quote.email)) return fail('El correo no parece válido. Revísalo o déjalo en blanco.', 400)
      }
      // Un formulario completamente vacío no vale la pena guardarlo.
      if (!quote.service && !quote.location && !quote.details && !quote.contact) {
        return NextResponse.json({ ok: true, saved: false })
      }
      if (!(await underRateLimit(req))) return fail('Demasiadas solicitudes seguidas. Inténtalo más tarde.', 429)

      await updateJSON<Quote[]>(KEY, [], (quotes) => [...keepFresh(quotes), quote].slice(-MAX_STORED))
      if (quote.channel === 'callback') {
        if (await firstCallbackRecently(quote.contact)) await notifyTelegram(telegramText(quote, req))
      } else if (worthNotifying(quote) && (await firstNoticeRecently(req))) {
        await notifyTelegram(telegramText(quote, req))
      }
      return NextResponse.json({ ok: true, saved: true })
    } catch (e) {
      return serverError(e)
    }
  }

  // ----- Admin -----
  const denied = await requireAdmin(req)
  if (denied) return denied

  if (body.action === 'setConfig') {
    try {
      const config: QuotesConfig = { enabled: body.config?.enabled === true }
      await writeJSON(CONFIG_KEY, config)
      return NextResponse.json({ config })
    } catch (e) {
      return serverError(e)
    }
  }

  if (body.action === 'status') {
    const status = STATUSES.find((s) => s === body.status)
    if (!body.id || !status) return fail('Datos no válidos.', 400)
    try {
      const quotes = await updateJSON<Quote[]>(KEY, [], (list) =>
        keepFresh(list).map((q) => (q.id === body.id ? { ...q, status } : q)),
      )
      return NextResponse.json({ quotes: quotes.sort((a, b) => b.createdAt - a.createdAt) })
    } catch (e) {
      return serverError(e)
    }
  }

  return fail('Acción no válida', 400)
}

export async function DELETE(req: Request) {
  const denied = await requireAdmin(req)
  if (denied) return denied
  try {
    const { id } = await req.json()
    const quotes = await updateJSON<Quote[]>(KEY, [], (list) => keepFresh(list).filter((q) => q.id !== id))
    return NextResponse.json({ quotes: quotes.sort((a, b) => b.createdAt - a.createdAt) })
  } catch (e) {
    return serverError(e)
  }
}
