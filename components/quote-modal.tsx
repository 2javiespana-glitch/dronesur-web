'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'
import { LegalLink } from '@/components/legal-link'
import { ArrowLeft, CheckCircle2, Mail, Phone, X } from 'lucide-react'
import { CATEGORIES, SITE, type Category } from '@/lib/content'
import { trackEvent } from '@/lib/analytics'
import { useSite } from '@/components/site-provider'
import { WhatsAppIcon } from '@/components/icons'
import { openEmail } from '@/lib/email-link'
import { useDialogFocus } from '@/lib/use-dialog-focus'
import { LEGAL } from '@/lib/legal'
import {
  FALLBACK_DISCOUNT_MESSAGE,
  normalizeQuoteDiscount,
  type QuoteDiscount,
} from '@/lib/quotes'

type QuoteContextValue = {
  open: (opts?: { service?: string; discount?: boolean; location?: string }) => void
}

const QuoteContext = createContext<QuoteContextValue | null>(null)

export function QuoteProvider({ children }: { children: React.ReactNode }) {
  const { t, tl, lang, isUal } = useSite()
  const [isOpen, setIsOpen] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)
  useDialogFocus(isOpen, dialogRef)
  const [service, setService] = useState('')
  const [location, setLocation] = useState('')
  const [details, setDetails] = useState('')
  const [contact, setContact] = useState('') // teléfono o correo (solo en «Te contactamos nosotros»)
  const [name, setName] = useState('') // nombre (opcional, solo en «Te contactamos nosotros»)
  const [callWhen, setCallWhen] = useState<'asap' | 'morning' | 'afternoon' | 'exact'>('asap')
  const [callExact, setCallExact] = useState('') // hora concreta (HH:MM)
  // Qué ha elegido el cliente: 'choose' = las dos mitades; 'quote' = pide presupuesto (WhatsApp / correo);
  // 'callback' = te contactamos nosotros.
  const [mode, setMode] = useState<'choose' | 'quote' | 'callback'>('choose')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [sendError, setSendError] = useState('')
  const [website, setWebsite] = useState('') // cuadro trampa para programas spam: debe quedar vacío
  // ¿Está activada la opción «Te contactamos nosotros»? (interruptor del admin). null = todavía cargando.
  const [quotesEnabled, setQuotesEnabled] = useState<boolean | null>(null)
  const [discount, setDiscount] = useState(true)
  // Ajustes de la casilla de descuento (los decide el admin). null = todavía cargando: la casilla no se muestra.
  const [discountCfg, setDiscountCfg] = useState<QuoteDiscount | null>(null)
  // ¿La oferta está elegida para esta cara (web principal o /ual)? Lo decide el admin. Hasta cargar, no se muestra.
  const [promoHere, setPromoHere] = useState(false)
  // Letra pequeña bajo la casilla del descuento (la escribe el admin; vacío = no se muestra).
  const [finePrintCfg, setFinePrintCfg] = useState<{ es: string; en: string }>({ es: '', en: '' })
  const [categories, setCategories] = useState<Category[]>(CATEGORIES)

  // La casilla solo sale en la cara que hayas elegido en el admin («mostrar en la web principal» o «en /ual»).
  // Se comprueba aquí, no solo al cargar, porque este formulario sigue montado al pasar de una cara a otra.
  const offerEnabled = promoHere && discountCfg !== null
  // Solo cuenta como «pedir descuento» si la casilla está activada en el admin y marcada.
  const discountOn = offerEnabled && discount
  const custom = (es: string | undefined, en: string | undefined) => ((lang === 'en' ? en : es) ?? '').trim()
  const discountLabel = custom(discountCfg?.labelEs, discountCfg?.labelEn) || t('wa.discount')
  const discountMessage =
    custom(discountCfg?.messageEs, discountCfg?.messageEn) || FALLBACK_DISCOUNT_MESSAGE[lang === 'en' ? 'en' : 'es']

  const finePrint = (lang === 'en' ? finePrintCfg.en : finePrintCfg.es).trim()

  const open = (opts?: { service?: string; discount?: boolean; location?: string }) => {
    if (opts?.service) setService(opts.service)
    if (opts?.location) setLocation(opts.location)
    if (typeof opts?.discount === 'boolean') setDiscount(opts.discount)
    setMode('choose')
    setSent(false)
    setSendError('')
    setIsOpen(true)
  }

  // Al abrir el formulario, carga las categorías reales (las creadas u ocultadas desde el admin).
  useEffect(() => {
    if (!isOpen) return
    let cancelled = false
    fetch('/api/categories', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data)) setCategories(data)
      })
      .catch(() => {
        // Si falla, se muestran las categorías de siempre.
      })
    return () => {
      cancelled = true
    }
  }, [isOpen])

  // Al abrir el formulario, lee los ajustes de la casilla de descuento (activada/desactivada y sus textos).
  useEffect(() => {
    if (!isOpen) return
    let cancelled = false
    fetch('/api/settings', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled) return
        setDiscountCfg(normalizeQuoteDiscount(data?.quoteDiscount))
        setPromoHere((data?.promoWhere === 'main' ? 'main' : 'ual') === (isUal ? 'ual' : 'main'))
        const po = data?.promoOverride
        setFinePrintCfg({
          es: typeof po?.finePrintEs === 'string' ? po.finePrintEs : '',
          en: typeof po?.finePrintEn === 'string' ? po.finePrintEn : '',
        })
      })
      .catch(() => {
        // Si falla, se muestra la casilla de siempre (activada, con los textos de siempre).
        if (!cancelled) {
          setDiscountCfg((prev) => prev ?? normalizeQuoteDiscount(null))
          setPromoHere(isUal) // sin conexión se deja como siempre: la oferta solo en /ual
        }
      })
    return () => {
      cancelled = true
    }
  }, [isOpen, isUal])

  // ¿Está activado guardar las solicitudes? (interruptor del admin). Si no, no se menciona ni se envía nada.
  useEffect(() => {
    if (!isOpen) return
    let cancelled = false
    fetch('/api/quotes?config=1', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled) setQuotesEnabled(data?.enabled === true)
      })
      .catch(() => {
        if (!cancelled) setQuotesEnabled(false)
      })
    return () => {
      cancelled = true
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [isOpen])

  const buildMessage = () => {
    const lines: string[] = []
    if (lang === 'es') {
      lines.push('¡Hola Dronesur! Me gustaría pedir un presupuesto.')
      if (service) lines.push(`• Servicio: ${service}`)
      if (location) lines.push(`• Localidad: ${location}`)
      if (details) lines.push(`• Detalles: ${details}`)
      if (discountOn) lines.push(`• ${discountMessage}`)
    } else {
      lines.push('Hi Dronesur! I would like to request a quote.')
      if (service) lines.push(`• Service: ${service}`)
      if (location) lines.push(`• Location: ${location}`)
      if (details) lines.push(`• Details: ${details}`)
      if (discountOn) lines.push(`• ${discountMessage}`)
    }
    return lines.join('\n')
  }

  // Medición (solo con cookies aceptadas): se envía el canal elegido y el nombre del servicio de la lista.
  // Nunca la localidad, los detalles ni el contacto, que escribe el visitante.
  const trackLead = (method: 'whatsapp' | 'email' | 'callback') =>
    trackEvent('generate_lead', { method, ...(service ? { service } : {}) })

  // «Pide tu presupuesto»: se abre WhatsApp con el mensaje ya escrito. No se guarda nada en el servidor:
  // el mensaje lo envía el propio cliente.
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    trackLead('whatsapp')
    const url = `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(buildMessage())}`
    window.open(url, '_blank', 'noopener,noreferrer')
    setIsOpen(false)
  }

  // Lo mismo, pero abriendo el programa de correo con el mensaje ya escrito.
  const sendByEmail = () => {
    trackLead('email')
    const subject = lang === 'es' ? 'Solicitud de presupuesto' : 'Quote request'
    openEmail(LEGAL.email, subject, buildMessage())
    setIsOpen(false)
  }

  // Teléfono (9+ cifras) o correo con forma válida.
  const contactOk = (() => {
    const c = contact.trim()
    if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c)) return true
    return /^\+?[\d\s().-]+$/.test(c) && c.replace(/\D/g, '').length >= 9
  })()

  // La hora que se manda siempre va en español: el aviso lo lees tú.
  const callTimeText =
    callWhen === 'asap'
      ? 'Cuanto antes'
      : callWhen === 'morning'
        ? 'Por la mañana'
        : callWhen === 'afternoon'
          ? 'Por la tarde'
          : callExact
            ? `A las ${callExact}`
            : ''

  // «Te contactamos nosotros»: aquí SÍ se guarda, y solo al pulsar «Enviar». Te llega un aviso por Telegram.
  const sendCallback = async (e: React.FormEvent) => {
    e.preventDefault()
    if (sending) return
    setSendError('')
    if (!contactOk) {
      setSendError(
        lang === 'es'
          ? 'Escribe un teléfono (9 cifras o más) o un correo válido para poder contactarte.'
          : 'Please enter a valid phone number (9+ digits) or email so we can contact you.',
      )
      return
    }
    if (callWhen === 'exact' && !callExact) {
      setSendError(lang === 'es' ? 'Elige la hora a la que prefieres que te llamemos.' : 'Choose the time you would like us to call.')
      return
    }
    setSending(true)
    try {
      const res = await fetch('/api/quotes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'submit',
          quote: {
            service,
            location,
            details,
            contact: contact.trim(),
            name: name.trim(),
            callTime: callTimeText,
            discount: discountOn,
            lang,
            channel: 'callback',
            website,
          },
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || data?.saved !== true) {
        throw new Error(typeof data?.error === 'string' ? data.error : '')
      }
      trackLead('callback')
      setSent(true)
      // Ya está enviado: se borra lo escrito para que no quede en el formulario.
      setContact('')
      setName('')
      setDetails('')
      setLocation('')
      setCallWhen('asap')
      setCallExact('')
    } catch (err) {
      const msg = err instanceof Error ? err.message : ''
      setSendError(
        msg ||
          (lang === 'es'
            ? 'No se ha podido enviar. Inténtalo de nuevo o escríbenos por WhatsApp.'
            : 'We could not send it. Please try again or message us on WhatsApp.'),
      )
    } finally {
      setSending(false)
    }
  }

  const es = lang === 'es'
  // Si la opción «Te contactamos nosotros» está desactivada en el admin, solo queda «Pide tu presupuesto».
  const callbackAvailable = quotesEnabled !== false
  const view = callbackAvailable ? mode : 'quote'

  const inputCls =
    'w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]'

  // Campos que comparten las dos opciones: servicio, localidad y detalles.
  const commonFields = (idPrefix: string, detailsLabel: string) => (
    <>
      <div>
        <label className="mb-1.5 block text-sm font-medium" htmlFor={`${idPrefix}-service`}>
          {t('wa.service')}
        </label>
        <select id={`${idPrefix}-service`} value={service} onChange={(e) => setService(e.target.value)} className={inputCls}>
          <option value="">{t('wa.selectPlaceholder')}</option>
          {categories
            .filter((c) => c.visible !== false)
            .map((c) => (
              <option key={c.slug} value={tl(c.title)}>
                {tl(c.title)}
              </option>
            ))}
        </select>
      </div>

      <div>
        <label className="mb-1.5 block text-sm font-medium" htmlFor={`${idPrefix}-loc`}>
          {t('wa.location')}
        </label>
        <input
          id={`${idPrefix}-loc`}
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          className={inputCls}
          placeholder="Almería, Málaga, Granada…"
        />
      </div>

      <div>
        <label className="mb-1.5 block text-sm font-medium" htmlFor={`${idPrefix}-det`}>
          {detailsLabel}
        </label>
        <textarea
          id={`${idPrefix}-det`}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          rows={3}
          className={`${inputCls} resize-none`}
        />
      </div>

      {/* Cuadro trampa: una persona no lo ve. Si un programa spam lo rellena, la solicitud se descarta. */}
      <input
        type="text"
        name="website"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute -left-[9999px] h-0 w-0 opacity-0"
      />

      {offerEnabled && (
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[var(--gold)]/40 bg-[var(--gold)]/10 p-3">
          <input
            type="checkbox"
            checked={discount}
            onChange={(e) => setDiscount(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[var(--gold)]"
          />
          <span className="min-w-0">
            <span className="block text-sm font-medium text-foreground">{discountLabel}</span>
            {finePrint && (
              <span className="mt-1 block whitespace-pre-line text-xs font-normal text-muted-foreground">{finePrint}</span>
            )}
          </span>
        </label>
      )}
    </>
  )

  const backButton = callbackAvailable && (
    <button
      type="button"
      onClick={() => {
        setMode('choose')
        setSendError('')
      }}
      className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition hover:text-gold"
    >
      <ArrowLeft className="h-4 w-4" />
      {es ? 'Cambiar de opción' : 'Change option'}
    </button>
  )

  return (
    <QuoteContext.Provider value={{ open }}>
      {children}
      {isOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t('wa.title')}
        >
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setIsOpen(false)} />
          <div
            ref={dialogRef}
            className={`animate-fade-up relative z-10 max-h-[calc(100svh-2rem)] w-full overflow-y-auto overscroll-contain rounded-2xl border border-border bg-card p-6 shadow-2xl sm:p-8 ${
              view === 'choose' ? 'max-w-2xl' : 'max-w-lg'
            }`}
          >
            <button
              onClick={() => setIsOpen(false)}
              className="absolute right-4 top-4 rounded-full p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
              aria-label={t('wa.close')}
            >
              <X className="h-5 w-5" />
            </button>

            {/* ---------- Dos mitades: el cliente elige cómo prefiere ---------- */}
            {view === 'choose' && (
              <>
                <div className="mb-6 pr-8">
                  <span className="inline-flex items-center gap-2 rounded-full bg-[var(--gold)]/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-gold">
                    <WhatsAppIcon className="h-3.5 w-3.5" />
                    {t('wa.title')}
                  </span>
                  <p className="mt-3 text-sm text-muted-foreground">
                    {es ? '¿Cómo prefieres hacerlo?' : 'How would you like to do it?'}
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setMode('quote')}
                    className="group flex flex-col items-start gap-3 rounded-2xl border border-border bg-background p-5 text-left transition hover:border-[var(--gold)] hover:bg-[var(--gold)]/5"
                  >
                    <span className="flex items-center gap-2 text-gold">
                      <WhatsAppIcon className="h-6 w-6" />
                      <Mail className="h-6 w-6" />
                    </span>
                    <span className="text-base font-bold">{es ? 'Pide tu presupuesto' : 'Request your quote'}</span>
                    <span className="text-sm text-muted-foreground">
                      {es
                        ? 'Cuéntanos qué necesitas y nos escribes tú por WhatsApp o por correo.'
                        : 'Tell us what you need and message us yourself by WhatsApp or email.'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMode('callback')}
                    className="group flex flex-col items-start gap-3 rounded-2xl border border-border bg-background p-5 text-left transition hover:border-[var(--gold)] hover:bg-[var(--gold)]/5"
                  >
                    <span className="flex items-center gap-2 text-gold">
                      <Phone className="h-6 w-6" />
                    </span>
                    <span className="text-base font-bold">{es ? 'Te contactamos nosotros' : 'We contact you'}</span>
                    <span className="text-sm text-muted-foreground">
                      {es
                        ? 'Déjanos tu teléfono o correo y la hora que te va mejor, y te llamamos nosotros.'
                        : 'Leave your phone or email and the best time, and we will get back to you.'}
                    </span>
                  </button>
                </div>
              </>
            )}

            {/* ---------- Pide tu presupuesto (WhatsApp / correo). No guarda nada. ---------- */}
            {view === 'quote' && (
              <>
                {backButton}
                <div className="mb-5 pr-8">
                  <span className="inline-flex items-center gap-2 rounded-full bg-[var(--gold)]/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-gold">
                    <WhatsAppIcon className="h-3.5 w-3.5" />
                    {es ? 'Pide tu presupuesto' : 'Request your quote'}
                  </span>
                  <p className="mt-3 text-sm text-muted-foreground">{t('wa.intro')}</p>
                </div>

                <form onSubmit={submit} className="space-y-4">
                  {commonFields('q', t('wa.details'))}

                  <p className="text-xs text-muted-foreground">
                    {es
                      ? 'No guardamos nada de lo que escribes aquí: se abre WhatsApp o tu correo con el mensaje ya escrito y lo envías tú.'
                      : 'We do not save anything you type here: WhatsApp or your email app opens with the message already written, and you send it yourself.'}
                  </p>

                  <button
                    type="submit"
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--gold)] px-4 py-3 text-sm font-semibold text-[var(--gold-foreground)] transition hover:bg-[var(--gold-soft)]"
                  >
                    <WhatsAppIcon className="h-4 w-4" />
                    {t('wa.send')}
                  </button>

                  <button
                    type="button"
                    onClick={sendByEmail}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-border px-4 py-3 text-sm font-semibold transition hover:border-[var(--gold)] hover:text-gold"
                  >
                    <Mail className="h-4 w-4" />
                    {es ? 'Enviar por correo' : 'Send by email'}
                  </button>
                </form>
              </>
            )}

            {/* ---------- Te contactamos nosotros. Se guarda SOLO al pulsar «Enviar». ---------- */}
            {view === 'callback' && !sent && (
              <>
                {backButton}
                <div className="mb-5 pr-8">
                  <span className="inline-flex items-center gap-2 rounded-full bg-[var(--gold)]/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-gold">
                    <Phone className="h-3.5 w-3.5" />
                    {es ? 'Te contactamos nosotros' : 'We contact you'}
                  </span>
                  <p className="mt-3 text-sm text-muted-foreground">
                    {es
                      ? 'Déjanos tus datos y te llamamos con el presupuesto. No hace falta que hagas nada más.'
                      : 'Leave your details and we will call you with your quote. Nothing else needed.'}
                  </p>
                </div>

                <form onSubmit={(e) => void sendCallback(e)} className="space-y-4" noValidate>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium" htmlFor="c-name">
                      {es ? 'Tu nombre (opcional)' : 'Your name (optional)'}
                    </label>
                    <input
                      id="c-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={80}
                      autoComplete="name"
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium" htmlFor="c-contact">
                      {es ? 'Tu teléfono o correo' : 'Your phone or email'}
                    </label>
                    <input
                      id="c-contact"
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      maxLength={120}
                      autoComplete="tel"
                      inputMode="text"
                      required
                      className={inputCls}
                      placeholder={es ? '600 000 000 o tu@correo.com' : '600 000 000 or you@email.com'}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium" htmlFor="c-when">
                      {es ? '¿Cuándo prefieres que te llamemos?' : 'When would you like us to call?'}
                    </label>
                    <select
                      id="c-when"
                      value={callWhen}
                      onChange={(e) => setCallWhen(e.target.value as typeof callWhen)}
                      className={inputCls}
                    >
                      <option value="asap">{es ? 'Cuanto antes' : 'As soon as possible'}</option>
                      <option value="morning">{es ? 'Por la mañana' : 'In the morning'}</option>
                      <option value="afternoon">{es ? 'Por la tarde' : 'In the afternoon'}</option>
                      <option value="exact">{es ? 'A una hora concreta' : 'At a specific time'}</option>
                    </select>
                    {callWhen === 'exact' && (
                      <input
                        type="time"
                        value={callExact}
                        onChange={(e) => setCallExact(e.target.value)}
                        aria-label={es ? 'Hora de la llamada' : 'Call time'}
                        className={`${inputCls} mt-2`}
                      />
                    )}
                  </div>

                  {commonFields('c', es ? 'Más información de interés (opcional)' : 'Anything else we should know (optional)')}

                  <p className="text-xs text-muted-foreground">
                    {es
                      ? 'Solo guardamos estos datos cuando pulsas «Enviar», para poder contactarte. No guardamos nada mientras escribes. Más información en la '
                      : 'We only save these details when you press “Send”, so we can contact you. We save nothing while you type. More information in the '}
                    <LegalLink
                      href="/politica-de-privacidad"
                      onClick={() => setIsOpen(false)}
                      className="underline underline-offset-2 hover:text-gold"
                    >
                      {es ? 'Política de privacidad' : 'Privacy policy'}
                    </LegalLink>
                    .
                  </p>

                  {sendError && (
                    <p role="alert" className="text-sm text-destructive">
                      {sendError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={sending}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--gold)] px-4 py-3 text-sm font-semibold text-[var(--gold-foreground)] transition hover:bg-[var(--gold-soft)] disabled:opacity-60"
                  >
                    {sending ? (es ? 'Enviando…' : 'Sending…') : es ? 'Enviar' : 'Send'}
                  </button>
                </form>
              </>
            )}

            {/* ---------- Confirmación ---------- */}
            {view === 'callback' && sent && (
              <div className="flex flex-col items-center gap-4 py-6 text-center">
                <CheckCircle2 className="h-12 w-12 text-gold" />
                <h3 className="text-xl font-bold">{es ? '¡Recibido!' : 'Received!'}</h3>
                <p className="max-w-sm text-sm text-muted-foreground">
                  {es
                    ? 'Gracias. Nos pondremos en contacto contigo lo antes posible con tu presupuesto.'
                    : 'Thank you. We will get in touch with you as soon as possible with your quote.'}
                </p>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="rounded-lg border border-border px-5 py-2.5 text-sm font-semibold transition hover:border-[var(--gold)] hover:text-gold"
                >
                  {t('wa.close')}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </QuoteContext.Provider>
  )
}

export function useQuote() {
  const ctx = useContext(QuoteContext)
  if (!ctx) throw new Error('useQuote must be used within QuoteProvider')
  return ctx
}
