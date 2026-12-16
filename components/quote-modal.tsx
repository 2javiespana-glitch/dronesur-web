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
import { SITE } from '@/lib/content'
import { trackEvent } from '@/lib/analytics'
import { useSite } from '@/components/site-provider'
import { WhatsAppIcon } from '@/components/icons'
import { openEmail } from '@/lib/email-link'
import { useDialogFocus } from '@/lib/use-dialog-focus'
import { LEGAL } from '@/lib/legal'
import {
  FALLBACK_DISCOUNT_MESSAGE,
  QUOTE_PROVINCES,
  QUOTE_PROVINCE_OTHER,
  normalizeQuoteDiscount,
  type QuoteDiscount,
} from '@/lib/quotes'
import { cleanEndsAt } from '@/lib/promo-expiry'
import { usePromoExpired } from '@/components/use-promo-expired'
import { Countdown } from '@/components/promo-countdown'

type QuoteContextValue = {
  open: (opts?: { service?: string; discount?: boolean; location?: string }) => void
}

const QuoteContext = createContext<QuoteContextValue | null>(null)

export function QuoteProvider({ children }: { children: React.ReactNode }) {
  const { t, lang, isUal } = useSite()
  const [isOpen, setIsOpen] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)
  useDialogFocus(isOpen, dialogRef)
  const [service, setService] = useState('')
  const [location, setLocation] = useState('')
  const [details, setDetails] = useState('')
  // Campos de «Te contactamos nosotros». Obligatorios: nombre, teléfono y lugar. El resto es opcional.
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('') // opcional: solo de respaldo si el teléfono falla
  const [contactVia, setContactVia] = useState<'call' | 'whatsapp' | 'email'>('call')
  const [callTime, setCallTime] = useState('') // hora que prefiere, escrita por él en texto libre
  const [province, setProvince] = useState('') // '' | una provincia de la lista | QUOTE_PROVINCE_OTHER
  const [otherPlace, setOtherPlace] = useState('') // si elige «Otro»: de dónde es
  const [needBy, setNeedBy] = useState('') // fecha aproximada (AAAA-MM-DD)
  const [extra, setExtra] = useState('') // «algo más que quieras añadir»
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
  // Fin programado de la oferta (null = sin fecha). Pasada esa hora, la casilla del descuento deja de salir.
  const [promoEndsAt, setPromoEndsAt] = useState<number | null>(null)
  // Letra pequeña bajo la casilla del descuento (la escribe el admin; vacío = no se muestra).
  const [finePrintCfg, setFinePrintCfg] = useState<{ es: string; en: string }>({ es: '', en: '' })

  // La casilla solo sale en la cara que hayas elegido en el admin («mostrar en la web principal» o «en /ual»).
  // Se comprueba aquí, no solo al cargar, porque este formulario sigue montado al pasar de una cara a otra.
  // `usePromoExpired` se vuelve true solo cuando llega la hora de fin, aunque el formulario esté abierto: la casilla desaparece sola.
  const promoGone = usePromoExpired(promoEndsAt)
  const offerEnabled = promoHere && discountCfg !== null && !promoGone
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

  // Al abrir el formulario, lee los ajustes de la casilla de descuento (activada/desactivada y sus textos).
  useEffect(() => {
    if (!isOpen) return
    let cancelled = false
    fetch('/api/settings', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled) return
        setDiscountCfg(normalizeQuoteDiscount(data?.quoteDiscount))
        // Solo sale si el interruptor «Mostrar descuento» del admin está activo y es la cara elegida.
        setPromoHere(data?.promoOn !== false && (data?.promoWhere === 'main' ? 'main' : 'ual') === (isUal ? 'ual' : 'main'))
        setPromoEndsAt(cleanEndsAt(data?.promoEndsAt))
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
    trackEvent('generate_lead', { method })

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

  const es = lang === 'es'

  const normPlace = (v: string) =>
    v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

  // Pasa a «Te contactamos nosotros». Si ya había una localidad (por ejemplo, venías de la página de una ciudad),
  // se preselecciona la provincia si está en la lista, o «Otro» con ese texto.
  const goCallback = () => {
    if (!province && location.trim()) {
      const match = QUOTE_PROVINCES.find((p) => normPlace(p) === normPlace(location))
      if (match) {
        setProvince(match)
      } else {
        setProvince(QUOTE_PROVINCE_OTHER)
        setOtherPlace(location.trim())
      }
    }
    setMode('callback')
  }

  const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
  const phoneOk = /^\+?[\d\s().-]+$/.test(phone.trim()) && phone.replace(/\D/g, '').length >= 9
  const placeText = province === QUOTE_PROVINCE_OTHER ? otherPlace.trim() : province

  // «Te contactamos nosotros»: aquí SÍ se guarda, y solo al pulsar «Enviar». Te llega un aviso por Telegram.
  const sendCallback = async (e: React.FormEvent) => {
    e.preventDefault()
    if (sending) return
    setSendError('')
    if (name.trim().length < 2) {
      setSendError(es ? 'Escribe tu nombre.' : 'Please enter your name.')
      return
    }
    if (!phoneOk) {
      setSendError(
        es
          ? 'Escribe un teléfono válido (9 cifras o más) para poder contactarte.'
          : 'Please enter a valid phone number (9+ digits) so we can contact you.',
      )
      return
    }
    if (contactVia === 'email' && !email.trim()) {
      setSendError(es ? 'Escribe tu correo para que podamos escribirte.' : 'Please enter your email so we can write to you.')
      return
    }
    if (email.trim() && !EMAIL_OK.test(email.trim())) {
      setSendError(es ? 'El correo no parece válido. Revísalo o déjalo en blanco.' : 'The email does not look valid. Check it or leave it blank.')
      return
    }
    if (!province) {
      setSendError(es ? 'Elige tu provincia.' : 'Please choose your province.')
      return
    }
    if (province === QUOTE_PROVINCE_OTHER && otherPlace.trim().length < 2) {
      setSendError(es ? 'Cuéntanos de dónde eres.' : 'Please tell us where you are from.')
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
            location: placeText,
            details,
            extra: extra.trim(),
            contact: phone.trim(),
            email: email.trim(),
            name: name.trim(),
            contactVia,
            callTime: callTime.trim(),
            needBy,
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
      setName('')
      setPhone('')
      setEmail('')
      setContactVia('call')
      setCallTime('')
      setProvince('')
      setOtherPlace('')
      setNeedBy('')
      setExtra('')
      setDetails('')
      setLocation('')
    } catch (err) {
      const msg = err instanceof Error ? err.message : ''
      setSendError(
        msg ||
          (es
            ? 'No se ha podido enviar. Inténtalo de nuevo o escríbenos por WhatsApp.'
            : 'We could not send it. Please try again or message us on WhatsApp.'),
      )
    } finally {
      setSending(false)
    }
  }

  // Si la opción «Te contactamos nosotros» está desactivada en el admin, solo queda «Pide tu presupuesto».
  const callbackAvailable = quotesEnabled !== false
  const view = callbackAvailable ? mode : 'quote'

  const inputCls =
    'w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]'

  const requiredMark = (
    <span aria-hidden="true" className="text-gold">
      {' '}
      *
    </span>
  )

  const serviceField = (idPrefix: string) => (
    <div>
      <label className="mb-1.5 block text-sm font-medium" htmlFor={`${idPrefix}-service`}>
        {t('wa.service')}
      </label>
      <input
        id={`${idPrefix}-service`}
        type="text"
        value={service}
        onChange={(e) => setService(e.target.value)}
        maxLength={80}
        className={inputCls}
        placeholder={es ? 'Ej.: evento, propiedades, deportes…' : 'E.g.: event, properties, sports…'}
      />
    </div>
  )

  // Cuadro trampa: una persona no lo ve. Si un programa spam lo rellena, la solicitud se descarta.
  const honeypot = (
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
  )

  const discountField = offerEnabled && (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[var(--gold)]/40 bg-[var(--gold)]/10 p-3">
      <input
        type="checkbox"
        checked={discount}
        onChange={(e) => setDiscount(e.target.checked)}
        className="mt-0.5 h-4 w-4 accent-[var(--gold)]"
      />
      <span className="min-w-0">
        <span className="block text-sm font-medium text-foreground">{discountLabel}</span>
        {typeof promoEndsAt === 'number' && <Countdown endsAt={promoEndsAt} en={lang === 'en'} compact />}
        {finePrint && (
          <span className="mt-1 block whitespace-pre-line text-xs font-normal text-muted-foreground">{finePrint}</span>
        )}
      </span>
    </label>
  )

  // Campos de «Pide tu presupuesto» (WhatsApp / correo): servicio, localidad y detalles.
  const commonFields = (idPrefix: string, detailsLabel: string) => (
    <>
      {serviceField(idPrefix)}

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

      {honeypot}
      {discountField}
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
                    onClick={goCallback}
                    className="group flex flex-col items-start gap-3 rounded-2xl border border-border bg-background p-5 text-left transition hover:border-[var(--gold)] hover:bg-[var(--gold)]/5"
                  >
                    <span className="flex items-center gap-2 text-gold">
                      <Phone className="h-6 w-6" />
                    </span>
                    <span className="text-base font-bold">{es ? 'Te contactamos nosotros' : 'We contact you'}</span>
                    <span className="text-sm text-muted-foreground">
                      {es
                        ? 'Déjanos tu nombre, tu teléfono y de dónde eres, y te llamamos o te escribimos nosotros.'
                        : 'Leave your name, phone and where you are from, and we will call or message you.'}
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
                      ? 'Déjanos tus datos y te contactamos con tu presupuesto. No hace falta que hagas nada más.'
                      : 'Leave your details and we will contact you with your quote. Nothing else needed.'}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {es ? 'Los campos con * son obligatorios.' : 'Fields marked * are required.'}
                  </p>
                </div>

                <form onSubmit={(e) => void sendCallback(e)} className="space-y-4" noValidate>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium" htmlFor="c-name">
                      {es ? 'Tu nombre' : 'Your name'}
                      {requiredMark}
                    </label>
                    <input
                      id="c-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={80}
                      autoComplete="name"
                      required
                      aria-required="true"
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium" htmlFor="c-phone">
                      {es ? 'Tu teléfono' : 'Your phone number'}
                      {requiredMark}
                    </label>
                    <input
                      id="c-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      maxLength={30}
                      autoComplete="tel"
                      inputMode="tel"
                      required
                      aria-required="true"
                      className={inputCls}
                      placeholder="600 000 000"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium" htmlFor="c-email">
                      {es ? 'Déjanos tu correo' : 'Leave us your email'}
                      {contactVia === 'email' ? requiredMark : es ? ' (opcional)' : ' (optional)'}
                    </label>
                    <input
                      id="c-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      maxLength={120}
                      autoComplete="email"
                      inputMode="email"
                      className={inputCls}
                      placeholder="tu@correo.com"
                    />
                    <p className="mt-1 text-xs text-muted-foreground">
                      {contactVia === 'email'
                        ? es
                          ? 'Te escribiremos a este correo con tu presupuesto.'
                          : 'We will write to you at this address with your quote.'
                        : es
                          ? 'Solo lo usaremos como respaldo, por si no conseguimos contactar contigo.'
                          : 'We will only use it as a backup, in case we cannot reach you.'}
                    </p>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium" htmlFor="c-via">
                      {es ? '¿Cómo prefieres que te contactemos?' : 'How would you like us to contact you?'}
                      {requiredMark}
                    </label>
                    <select
                      id="c-via"
                      required
                      aria-required="true"
                      value={contactVia}
                      onChange={(e) =>
                        setContactVia(e.target.value === 'whatsapp' ? 'whatsapp' : e.target.value === 'email' ? 'email' : 'call')
                      }
                      className={inputCls}
                    >
                      <option value="call">{es ? 'Con una llamada' : 'By phone call'}</option>
                      <option value="whatsapp">{es ? 'Por WhatsApp' : 'By WhatsApp'}</option>
                      <option value="email">{es ? 'Por correo' : 'By email'}</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium" htmlFor="c-when">
                      {es ? '¿A qué hora prefieres que te contactemos? (opcional)' : 'What time suits you best? (optional)'}
                    </label>
                    <input
                      id="c-when"
                      value={callTime}
                      onChange={(e) => setCallTime(e.target.value)}
                      maxLength={120}
                      className={inputCls}
                      placeholder={es ? 'Ej.: por las tardes, a partir de las 18:00' : 'E.g.: in the afternoon, after 6 pm'}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium" htmlFor="c-province">
                      {es ? 'Provincia' : 'Province'}
                      {requiredMark}
                    </label>
                    <select
                      id="c-province"
                      value={province}
                      onChange={(e) => setProvince(e.target.value)}
                      required
                      aria-required="true"
                      className={inputCls}
                    >
                      <option value="">{es ? 'Selecciona tu provincia' : 'Select your province'}</option>
                      {QUOTE_PROVINCES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                      <option value={QUOTE_PROVINCE_OTHER}>{es ? 'Otro' : 'Other'}</option>
                    </select>
                    {province === QUOTE_PROVINCE_OTHER && (
                      <input
                        value={otherPlace}
                        onChange={(e) => setOtherPlace(e.target.value)}
                        maxLength={120}
                        aria-label={es ? 'De dónde eres' : 'Where you are from'}
                        className={`${inputCls} mt-2`}
                        placeholder={es ? '¿De dónde eres? (localidad y provincia)' : 'Where are you from? (town and province)'}
                      />
                    )}
                  </div>

                  {serviceField('c')}

                  <div>
                    <label className="mb-1.5 block text-sm font-medium" htmlFor="c-det">
                      {es ? 'Cuéntanos qué necesitas (opcional)' : 'Tell us what you need (optional)'}
                    </label>
                    <textarea
                      id="c-det"
                      value={details}
                      onChange={(e) => setDetails(e.target.value)}
                      rows={3}
                      maxLength={1000}
                      className={`${inputCls} resize-none`}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium" htmlFor="c-need">
                      {es ? '¿Para cuándo lo necesitas? (opcional)' : 'When do you need it? (optional)'}
                    </label>
                    <input
                      id="c-need"
                      type="date"
                      value={needBy}
                      onChange={(e) => setNeedBy(e.target.value)}
                      min={new Date().toISOString().slice(0, 10)}
                      className={inputCls}
                    />
                    <p className="mt-1 text-xs text-muted-foreground">
                      {es ? 'Una fecha aproximada nos basta, no hace falta que sea exacta.' : 'An approximate date is enough; it does not need to be exact.'}
                    </p>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium" htmlFor="c-extra">
                      {es ? '¿Algo más que quieras añadir? (opcional)' : 'Anything else you would like to add? (optional)'}
                    </label>
                    <textarea
                      id="c-extra"
                      value={extra}
                      onChange={(e) => setExtra(e.target.value)}
                      rows={2}
                      maxLength={1000}
                      className={`${inputCls} resize-none`}
                    />
                  </div>

                  {honeypot}
                  {discountField}

                  <p className="text-xs text-muted-foreground">
                    {es ? (
                      <>
                        Responsable: {LEGAL.titular} (Dronesur). Finalidad: contactarte para darte tu presupuesto. Solo
                        guardamos estos datos cuando pulsas «Enviar» (nada mientras escribes), no los usamos para publicidad
                        ni los cedemos a terceros. Puedes ejercer tus derechos y ver más información en la{' '}
                      </>
                    ) : (
                      <>
                        Controller: {LEGAL.titular} (Dronesur). Purpose: to contact you with your quote. We only save these
                        details when you press “Send” (nothing while you type), we do not use them for advertising and we do
                        not hand them over to third parties. You can exercise your rights and find more information in the{' '}
                      </>
                    )}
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
                    ? 'Gracias. Te respondemos con tu presupuesto en un máximo de 24 horas.'
                    : 'Thank you. We will reply with your quote within 24 hours.'}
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
