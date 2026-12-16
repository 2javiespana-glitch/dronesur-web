'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Lock, LogOut, Pencil, Plus, Star, Trash2 } from 'lucide-react'
import { useSite } from '@/components/site-provider'
import { ReviewLimitsPanel } from '@/components/review-limits-panel'
import { ContentPanel } from '@/components/content-panel'
import { QuotesPanel } from '@/components/quotes-panel'
import { VisitsPanel } from '@/components/visits-panel'
import { LinksPanel } from '@/components/links-panel'
import { MediaManager } from '@/components/media-manager'
import { AdminAccordion } from '@/components/admin-accordion'
import {
  DEFAULT_QUOTE_DISCOUNT,
  FALLBACK_DISCOUNT_MESSAGE,
  normalizeQuoteDiscount,
  type QuoteDiscount,
} from '@/lib/quotes'
import { translate } from '@/lib/content'
import { EMPTY_SHOWCASE_TEXT, SHOWCASE_LIMITS, normalizeShowcaseText, type ShowcaseText } from '@/lib/showcase'
import { madridInputFromMs, msFromMadridInput, PROMO_TZ } from '@/lib/promo-expiry'
import { AutoSaveStatus, flushAllAutosaves, useAutoSave } from '@/lib/use-autosave'

type Review = {
  id: string
  name: string
  role: string
  rating: number
  text: string
  source?: 'public' | 'admin'
  approved?: boolean
  createdAt?: number
}

type Draft = Omit<Review, 'id'> & { date?: string } // date = 'YYYY-MM-DD' (vacío = hoy)

const EMPTY: Draft = { name: '', role: '', rating: 0, text: '', date: '' }

export default function AdminPage() {
  const { t } = useSite()
  const router = useRouter()
  const [reviews, setReviews] = useState<Review[]>([])
  const [reviewsError, setReviewsError] = useState('')
  // Apartados del admin que están abiertos. Puede haber varios a la vez: cada uno se cierra solo cuando tú lo cierras.
  const [openSections, setOpenSections] = useState<string[]>([])
  const isOpen = (id: string) => openSections.includes(id)
  const toggleSection = (id: string) =>
    setOpenSections((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]))

  const loadReviews = () => {
    fetch('/api/reviews', { cache: 'no-store', headers: { 'x-admin-password': pass } })
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setReviews(data)
      })
      .catch(() => setReviewsError('No se pudieron cargar las reseñas.'))
  }

  const addReview = async (draft: Draft) => {
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ action: 'add', review: draft }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        setReviewsError(data?.error || 'No se pudo guardar la reseña.')
        return
      }
      setReviews(data.reviews)
      setReviewsError('')
    } catch {
      setReviewsError('Error de conexión al guardar la reseña.')
    }
  }

  const updateReview = async (id: string, draft: Draft) => {
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ action: 'update', id, review: draft }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        setReviewsError(data?.error || 'No se pudo actualizar la reseña.')
        return
      }
      setReviews(data.reviews)
      setReviewsError('')
    } catch {
      setReviewsError('Error de conexión al actualizar la reseña.')
    }
  }

  const approveReview = async (id: string, approved: boolean) => {
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ action: 'approve', id, approved }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        setReviewsError(data?.error || 'No se pudo actualizar la opinión.')
        return
      }
      setReviews(data.reviews)
      setReviewsError('')
    } catch {
      setReviewsError('Error de conexión al actualizar la opinión.')
    }
  }

  const deleteReview = async (id: string) => {
    if (!confirm('¿Borrar esta reseña?')) return
    try {
      const res = await fetch('/api/reviews', {
        method: 'DELETE',
        headers: jsonHeaders,
        body: JSON.stringify({ id }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        setReviewsError(data?.error || 'No se pudo borrar la reseña.')
        return
      }
      setReviews(data.reviews)
    } catch {
      setReviewsError('Error de conexión al borrar la reseña.')
    }
  }

  type PromoOverride = {
    badgeEs: string
    titleEs: string
    textEs: string
    ctaEs: string
    badgeEn: string
    titleEn: string
    textEn: string
    ctaEn: string
    finePrintEs: string
    finePrintEn: string
  }
  const EMPTY_PROMO_OVERRIDE: PromoOverride = {
    badgeEs: '',
    titleEs: '',
    textEs: '',
    ctaEs: '',
    badgeEn: '',
    titleEn: '',
    textEn: '',
    ctaEn: '',
    finePrintEs: '',
    finePrintEn: '',
  }

  type SiteSettings = {
    promoWhere: 'main' | 'ual' // dónde se ve la oferta: web principal o /ual (siempre en una de las dos)
    promoEndsAt: number | null // fin programado de la oferta (ms). null = sin fecha de fin
    promoOn: boolean // interruptor general «Mostrar descuento» (banner + formulario + cuenta atrás)
    adminLink: boolean // enlace «Admin» visible en el pie de la web
    promo: boolean
    coverage: boolean
    guarantee: boolean
    reviews: boolean
    legal: boolean
    about: boolean
    pilot: boolean
    promoOverride: PromoOverride
    quoteDiscount: QuoteDiscount
    showcase: boolean // sección «oportunidad» (empieza oculta)
    showcaseCarousel: boolean // carrusel de fotos dentro de esa sección
    showcaseText: ShowcaseText
  }
  const DEFAULT_SETTINGS: SiteSettings = {
    promoWhere: 'ual',
    promoEndsAt: null,
    promoOn: true,
    adminLink: false,
    promo: true,
    coverage: true,
    guarantee: true,
    reviews: true,
    legal: true,
    about: true,
    pilot: true,
    promoOverride: EMPTY_PROMO_OVERRIDE,
    quoteDiscount: DEFAULT_QUOTE_DISCOUNT,
    showcase: false,
    showcaseCarousel: true,
    showcaseText: EMPTY_SHOWCASE_TEXT,
  }

  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS)
  const [settingsSaving, setSettingsSaving] = useState(false)
  const [settingsSaved, setSettingsSaved] = useState(false)
  const [settingsError, setSettingsError] = useState('')
  const [settingsLoaded, setSettingsLoaded] = useState(false) // el guardado automático espera a que se cargue lo guardado

  const loadSettings = () => {
    fetch('/api/settings', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (data && typeof data === 'object') {
          setSettings({
            ...DEFAULT_SETTINGS,
            ...data,
            promoOverride: { ...EMPTY_PROMO_OVERRIDE, ...(data.promoOverride ?? {}) },
            quoteDiscount: normalizeQuoteDiscount(data.quoteDiscount),
            showcaseText: normalizeShowcaseText(data.showcaseText),
          })
          setSettingsLoaded(true)
        }
      })
      .catch(() => setSettingsError('No se pudo cargar la configuración.'))
  }

  const saveSettings = async (next: SiteSettings) => {
    setSettings(next) // optimista: se ve el cambio al instante
    setSettingsSaving(true)
    setSettingsError('')
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ action: 'set', settings: next }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        setSettingsError(data?.error || 'No se pudo guardar.')
        return
      }
      setSettings(data)
      setSettingsSaved(true)
      setTimeout(() => setSettingsSaved(false), 1500)
    } catch {
      setSettingsError('Error de conexión al guardar.')
    } finally {
      setSettingsSaving(false)
    }
  }

  // Fin programado de la oferta. El campo de fecha trabaja SIEMPRE en hora de España (Madrid), desde donde entres.
  // Lo que escribes es un borrador: no se guarda hasta que pulsas «Guardar fecha» (o lo descartas con «Cancelar»).
  const [endsDraft, setEndsDraft] = useState<string | null>(null) // null = no estás editando
  const savedEnds = madridInputFromMs(settings.promoEndsAt)
  const endsValue = endsDraft ?? savedEnds
  const endsDirty = endsDraft !== null && endsDraft !== savedEnds
  const endsDraftMs = endsDraft ? msFromMadridInput(endsDraft) : null
  const saveEnds = async () => {
    if (endsDraftMs === null) return
    await saveSettings({ ...settings, promoEndsAt: endsDraftMs })
    setEndsDraft(null)
  }
  const clearEnds = async () => {
    await saveSettings({ ...settings, promoEndsAt: null })
    setEndsDraft(null)
  }
  const endsInfo = (() => {
    const ms = settings.promoEndsAt
    if (typeof ms !== 'number') return null
    const when = new Date(ms).toLocaleString('es-ES', { dateStyle: 'full', timeStyle: 'short', timeZone: PROMO_TZ })
    const left = ms - Date.now()
    if (left <= 0) return { over: true, text: `Esa fecha ya pasó (${when}, hora de España): la oferta NO se ve ahora en la web. Pon una fecha futura o quita la fecha.` }
    const days = Math.floor(left / 86400000)
    const hours = Math.floor((left % 86400000) / 3600000)
    return { over: false, text: `La oferta se ve hasta el ${when} (hora de España). Quedan ${days} d ${hours} h.` }
  })()

  // Cambia un campo de la casilla de descuento (se guarda solo; el interruptor guarda al instante).
  const setQuoteDiscount = (patch: Partial<QuoteDiscount>) =>
    setSettings((prev) => ({ ...prev, quoteDiscount: { ...prev.quoteDiscount, ...patch } }))

  const [authed, setAuthed] = useState(false)
  const [pass, setPass] = useState('')
  const [error, setError] = useState(false)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const [showForm, setShowForm] = useState(false)
  const jsonHeaders = { 'Content-Type': 'application/json', 'x-admin-password': pass }

  // Guardado automático de los textos del banner y de la casilla de descuento (sin botón).
  // Vigila solo los textos: los interruptores guardan al instante con saveSettings.
  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const { enabled: _discountEnabled, ...discountTexts } = settings.quoteDiscount
  const settingsAuto = useAutoSave({
    value: { promoOverride: settings.promoOverride, quoteDiscount: discountTexts, showcaseText: settings.showcaseText },
    enabled: settingsLoaded,
    save: async (_texts, { keepalive }) => {
      try {
        const res = await fetch('/api/settings', {
          method: 'POST',
          headers: jsonHeaders,
          body: JSON.stringify({ action: 'set', settings: settingsRef.current }),
          keepalive,
        })
        const data = await res.json().catch(() => null)
        // No se vuelve a escribir `settings` con la respuesta: pisaría lo que estás tecleando.
        return res.ok ? null : data?.error || 'No se pudo guardar.'
      } catch {
        return 'Error de conexión al guardar.'
      }
    },
  })

  // «Salir»: guarda lo pendiente y lleva a la web principal.
  const [leaving, setLeaving] = useState(false)
  const exitAdmin = async () => {
    setLeaving(true)
    const allSaved = await flushAllAutosaves()
    if (!allSaved && !confirm('Hay cambios que no se han podido guardar. ¿Salir de todos modos?')) {
      setLeaving(false)
      return
    }
    router.push('/')
  }

  const login = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const res = await fetch('/api/media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-password': pass },
        body: JSON.stringify({ action: 'check' }),
      })
      if (res.ok) {
        setAuthed(true)
        setError(false)
        loadReviews()
        loadSettings()
      } else {
        setError(true)
      }
    } catch {
      setError(true)
    }
  }

  const startAdd = () => {
    setEditingId(null)
    setDraft(EMPTY)
    setShowForm(true)
  }

  const startEdit = (r: Review) => {
    setEditingId(r.id)
    setDraft({
      name: r.name,
      role: r.role,
      rating: r.rating,
      text: r.text,
      date: r.createdAt ? new Date(r.createdAt).toISOString().slice(0, 10) : '',
    })
    setShowForm(true)
  }

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    if (!draft.name.trim() || !draft.text.trim()) return
    if (editingId) updateReview(editingId, draft)
    else addReview(draft)
    setShowForm(false)
    setDraft(EMPTY)
    setEditingId(null)
  }


  // La oferta sale siempre en una de las dos caras (web principal o /ual); aquí se elige en cuál.
  const promoWhere = settings.promoWhere
  const setPromoWhere = (where: 'main' | 'ual') => {
    if (where === promoWhere) return
    saveSettings({
      ...settings,
      promoWhere: where,
      promo: true,
      quoteDiscount: { ...settings.quoteDiscount, enabled: true },
    })
  }

  // Casilla "mostrar / ocultar" de cada sección de la página principal.
  const visibilityToggle = (
    key: Exclude<keyof SiteSettings, 'promoWhere' | 'promoEndsAt' | 'promoOverride' | 'quoteDiscount' | 'showcaseText'>,
    label: string,
    prefix = 'Mostrar en la web',
  ) => (
    <label className="mt-4 flex items-center gap-2.5 rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium transition hover:bg-muted">
      <input
        type="checkbox"
        checked={settings[key]}
        onChange={(e) => saveSettings({ ...settings, [key]: e.target.checked })}
        className="h-4 w-4 rounded border-input accent-[var(--gold)]"
      />
      {prefix}: {label}
      <span className="ml-auto text-xs font-normal text-muted-foreground">
        {settingsSaving ? 'Guardando…' : settingsSaved ? 'Guardado ✓' : ''}
      </span>
    </label>
  )

  const INDEX: { id: string; label: string }[] = [
    { id: 'admin-inicio', label: 'Carrusel' },
    { id: 'admin-descuento', label: 'Descuento' },
    { id: 'admin-servicios', label: 'Servicios' },
    { id: 'admin-sobre', label: 'Sobre nosotros' },
    { id: 'admin-piloto', label: 'Piloto' },
    { id: 'admin-cobertura', label: 'Cobertura' },
    { id: 'admin-legal', label: 'Legal' },
    { id: 'admin-garantia', label: 'Garantía' },
    { id: 'admin-resenas', label: 'Reseñas' },
    { id: 'admin-contacto', label: 'Contacto' },
    { id: 'admin-visitas', label: 'Visitas' },
    { id: 'admin-enlaces', label: 'Carteles' },
    { id: 'admin-boton', label: 'Botón de admin' },
  ]

  // Si entras con una dirección tipo /admin#admin-visitas, ese apartado se abre solo.
  useEffect(() => {
    if (!authed) return
    const hash = window.location.hash.slice(1)
    if (INDEX.some((i) => i.id === hash)) setOpenSections((cur) => (cur.includes(hash) ? cur : [...cur, hash]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authed])

  if (!authed) {
    return (
      <main className="flex min-h-[100svh] items-center justify-center px-4">
        <form
          onSubmit={login}
          className="w-full max-w-sm rounded-2xl border border-border bg-card p-8 shadow-xl"
        >
          <div className="mb-6 flex flex-col items-center text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--gold)]/15 text-gold">
              <Lock className="h-6 w-6" />
            </span>
            <h1 className="mt-4 text-xl font-bold">{t('admin.login')}</h1>
            <p className="mt-1 text-sm text-muted-foreground">Dronesur · {t('admin.title')}</p>
          </div>
          <label className="mb-1.5 block text-sm font-medium" htmlFor="pass">
            {t('admin.password')}
          </label>
          <input
            id="pass"
            type="password"
            value={pass}
            onChange={(e) => setPass(e.target.value)}
            autoFocus
            className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]"
          />
          {error && <p className="mt-2 text-sm text-destructive">{t('admin.wrong')}</p>}
          <button
            type="submit"
            className="mt-5 w-full rounded-lg bg-[var(--gold)] px-4 py-2.5 text-sm font-semibold text-[var(--gold-foreground)] transition hover:bg-[var(--gold-soft)]"
          >
            {t('admin.enter')}
          </button>
          <Link
            href="/"
            className="mt-4 flex items-center justify-center gap-2 text-xs text-muted-foreground transition hover:text-gold"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t('admin.back')}
          </Link>
        </form>
      </main>
    )
  }

  return (
    <div className="overflow-x-clip">
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">{t('admin.title')}</h1>
          <p className="text-sm text-muted-foreground">
            Drone<span className="text-gold">sur</span> · {reviews.length}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void exitAdmin()}
            disabled={leaving}
            className="inline-flex items-center gap-1.5 rounded-full border border-border px-3.5 py-2 text-xs font-semibold transition hover:bg-muted disabled:opacity-60"
          >
            <LogOut className="h-3.5 w-3.5" />
            {leaving ? 'Guardando…' : 'Salir'}
          </button>
        </div>
      </div>


      <p className="mt-6 text-sm text-muted-foreground">
        Toca un apartado para abrirlo; puedes tener varios abiertos a la vez y cada uno se cierra solo cuando tú lo cierras. Van en el mismo orden que la página principal, y cada uno tiene su casilla para
        mostrarlo u ocultarlo en la web.
      </p>

      {/* Lista de apartados desplegables */}
      <div className="mt-4 overflow-hidden rounded-2xl border border-border bg-card">

      {/* 1 · CARRUSEL (eslogan + vídeos + música) */}
      <AdminAccordion
        id="admin-inicio"
        n={1}
        title={'Carrusel'}
        desc={'Lo primero que se ve al abrir la web: el eslogan, el carrusel de vídeos y su música. Siempre visible.'}
        open={isOpen('admin-inicio')}
        onToggle={() => toggleSection('admin-inicio')}
      >
        <ContentPanel password={pass} show={['hero']} />
        <MediaManager password={pass} only="hero" />
        <ContentPanel password={pass} show={['music']} />
      </AdminAccordion>

      {/* 2 · BANNER DE BIENVENIDA / DESCUENTO */}
      <AdminAccordion
        id="admin-descuento"
        n={2}
        title={'Banner de bienvenida y descuento'}
        desc={'Eliges en qué web sale el descuento (la principal o /ual): el banner de debajo del carrusel, la casilla del formulario de presupuesto y la sección de oportunidad. Abajo editas los textos.'}
        open={isOpen('admin-descuento')}
        onToggle={() => toggleSection('admin-descuento')}
      >
        {/* Interruptor general: un solo botón para la web y para el formulario de presupuesto */}
        <label className="mt-4 flex items-center gap-2.5 rounded-xl border border-[var(--gold)]/40 bg-card px-4 py-3 text-sm font-semibold transition hover:bg-muted">
          <input
            type="checkbox"
            checked={settings.promoOn}
            onChange={(e) => saveSettings({ ...settings, promoOn: e.target.checked })}
            disabled={settingsSaving}
            className="h-4 w-4 rounded border-input accent-[var(--gold)]"
          />
          Mostrar descuento
          <span className="ml-auto text-xs font-normal text-muted-foreground">
            {settingsSaving ? 'Guardando…' : settingsSaved ? 'Guardado ✓' : settings.promoOn ? 'Activado' : 'Desactivado'}
          </span>
        </label>
        <p className="mt-2 text-xs text-muted-foreground">
          Un solo botón para todo: si está activado, el descuento se ve en la web (banner, cuenta atrás y menú) y también
          como casilla en el formulario de presupuesto. Si lo desactivas, o llega la fecha de fin, desaparece de los dos sitios.
        </p>

        {/* Selector: dónde sale el descuento. Siempre está en uno de los dos sitios. */}
        <div className="mt-4 rounded-2xl border border-border bg-card p-5">
          <p className="text-sm font-bold">¿Dónde se ve el descuento?</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Sale siempre en uno de los dos sitios. Lo que elijas se aplica a la vez al banner, a la casilla del
            formulario de presupuesto y a la sección de oportunidad. En el otro sitio no aparece nada de la oferta.
          </p>
          <div
            role="radiogroup"
            aria-label="Dónde se muestra el descuento"
            className="mt-4 grid grid-cols-2 gap-1 rounded-full border border-border bg-muted p-1"
          >
            {(
              [
                { value: 'main', label: 'Mostrar en la web principal', sub: 'dronesur.es' },
                { value: 'ual', label: 'Mostrar en /ual', sub: 'dronesur.es/ual' },
              ] as const
            ).map((opt) => {
              const active = promoWhere === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setPromoWhere(opt.value)}
                  disabled={settingsSaving}
                  className={`rounded-full px-3 py-2.5 text-center text-sm font-semibold transition disabled:opacity-60 ${
                    active
                      ? 'bg-[var(--gold)] text-[var(--gold-foreground)] shadow'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <span className="block">{opt.label}</span>
                  <span className={`block text-[11px] font-normal ${active ? 'opacity-80' : 'opacity-70'}`}>
                    {opt.sub}
                  </span>
                </button>
              )
            })}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Ahora mismo el descuento se ve en{' '}
            <span className="font-semibold text-foreground">
              {promoWhere === 'main' ? 'la web principal (dronesur.es)' : 'dronesur.es/ual'}
            </span>
            .{' '}
            {settingsSaving ? 'Guardando…' : settingsSaved ? 'Guardado ✓' : ''}
          </p>
        </div>

        {/* Programar el fin de la oferta: cuenta atrás visible para el cliente; al llegar a cero, la oferta desaparece sola */}
        <div className="mt-4 rounded-2xl border border-border bg-card p-5">
          <p className="text-sm font-bold">Programar el fin de la oferta (opcional)</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Pon el día y la hora en que acaba. Mientras tanto, el cliente ve una cuenta atrás en el banner. Cuando
            llega a cero, la oferta desaparece sola de la web: el banner, la casilla del formulario, la sección de
            oportunidad y el enlace «Promociones» del menú. La hora es siempre la de España (Madrid), estés donde estés. Sin fecha, la oferta no
            caduca.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <input
              type="datetime-local"
              value={endsValue}
              onChange={(e) => setEndsDraft(e.target.value)}
              disabled={settingsSaving}
              aria-label="Fecha y hora de fin de la oferta (hora de España)"
              className="rounded-lg border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]"
            />
            {endsDirty && (
              <>
                <button
                  type="button"
                  onClick={() => void saveEnds()}
                  disabled={settingsSaving || endsDraftMs === null}
                  className="rounded-full bg-[var(--gold)] px-5 py-2 text-sm font-semibold text-[var(--gold-foreground)] transition hover:bg-[var(--gold-soft)] disabled:opacity-60"
                >
                  Guardar fecha
                </button>
                <button
                  type="button"
                  onClick={() => setEndsDraft(null)}
                  disabled={settingsSaving}
                  className="rounded-full border border-border px-5 py-2 text-sm font-semibold transition hover:border-[var(--gold)] hover:text-gold disabled:opacity-60"
                >
                  Cancelar
                </button>
              </>
            )}
            {!endsDirty && settings.promoEndsAt !== null && (
              <button
                type="button"
                onClick={() => void clearEnds()}
                disabled={settingsSaving}
                className="rounded-full border border-border px-4 py-2 text-sm font-semibold transition hover:border-[var(--gold)] hover:text-gold disabled:opacity-60"
              >
                Quitar la fecha de fin
              </button>
            )}
          </div>
          {endsDirty && (
            <p className="mt-2 text-xs font-semibold text-gold">
              Cambio sin guardar: pulsa «Guardar fecha» para que se aplique, o «Cancelar» para dejarlo como estaba.
            </p>
          )}
          <p className={`mt-3 text-xs ${endsInfo?.over ? 'font-semibold text-destructive' : 'text-muted-foreground'}`}>
            {endsInfo ? endsInfo.text : 'Ahora mismo la oferta no tiene fecha de fin.'}
          </p>
        </div>
        {settingsError && <p className="mt-2 text-sm text-destructive">{settingsError}</p>}
      {/* Panel: Texto del banner de descuento */}
      <div className="mt-8">
        <h3 className="text-lg font-bold">Texto del banner (debajo del carrusel)</h3>
        <p className="text-sm text-muted-foreground">
          Deja un campo en blanco para usar el texto de siempre. Rellénalo para
          sustituirlo (ej. cambiar "15%" por "20%", o poner "Oferta Halloween").
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            void settingsAuto.flush()
          }}
          className="mt-4 grid gap-6 rounded-2xl border border-border bg-card p-6 sm:grid-cols-2"
        >
          {(
            [
              { lang: 'Español', badge: 'badgeEs', title: 'titleEs', text: 'textEs', cta: 'ctaEs' },
              { lang: 'English', badge: 'badgeEn', title: 'titleEn', text: 'textEn', cta: 'ctaEn' },
            ] as const
          ).map((col) => (
            <div key={col.lang} className="space-y-3">
              <h3 className="text-sm font-semibold text-muted-foreground">{col.lang}</h3>

              <div>
                <label className="mb-1 block text-xs font-medium">Insignia (ej. "NUEVOS CLIENTES")</label>
                <input
                  value={settings.promoOverride[col.badge]}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      promoOverride: { ...settings.promoOverride, [col.badge]: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">Título (ej. "15% de descuento")</label>
                <input
                  value={settings.promoOverride[col.title]}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      promoOverride: { ...settings.promoOverride, [col.title]: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">Texto descriptivo</label>
                <textarea
                  rows={2}
                  value={settings.promoOverride[col.text]}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      promoOverride: { ...settings.promoOverride, [col.text]: e.target.value },
                    })
                  }
                  className="w-full resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">Texto del botón</label>
                <input
                  value={settings.promoOverride[col.cta]}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      promoOverride: { ...settings.promoOverride, [col.cta]: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]"
                />
              </div>
            </div>
          ))}

          <div className="sm:col-span-2">
            <AutoSaveStatus status={settingsAuto.status} error={settingsAuto.error} />
          </div>
        </form>
      </div>


      {/* Panel: Letra pequeña del descuento (sale en el banner y en la casilla del formulario) */}
      <div className="mt-8">
        <h3 className="text-lg font-bold">Letra pequeña del descuento (condiciones)</h3>
        <p className="text-sm text-muted-foreground">
          Texto pequeño que sale debajo del texto del descuento, tanto en el banner como en la casilla del
          formulario de presupuesto. Úsalo para poner condiciones (por ejemplo, que solo vale para particulares).
          Déjalo en blanco para no mostrar nada.
        </p>
        <div className="mt-4 grid gap-6 rounded-2xl border border-border bg-card p-6 sm:grid-cols-2">
          {(
            [
              { lang: 'Español', field: 'finePrintEs', placeholder: 'Ej.: Descuento válido solo para particulares; no aplicable a empresas ni autónomos.' },
              { lang: 'English', field: 'finePrintEn', placeholder: 'E.g.: Discount valid for private individuals only; not applicable to companies or freelancers.' },
            ] as const
          ).map((col) => (
            <div key={col.lang} className="space-y-3">
              <h3 className="text-sm font-semibold text-muted-foreground">{col.lang}</h3>
              <textarea
                rows={3}
                value={settings.promoOverride[col.field]}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    promoOverride: { ...prev.promoOverride, [col.field]: e.target.value },
                  }))
                }
                maxLength={400}
                placeholder={col.placeholder}
                className="w-full resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]"
              />
            </div>
          ))}
          <div className="sm:col-span-2">
            <AutoSaveStatus status={settingsAuto.status} error={settingsAuto.error} />
          </div>
        </div>
      </div>

      {/* Panel: Casilla de descuento del formulario de presupuesto */}
      <div className="mt-8">
        <h3 className="text-lg font-bold">Texto de la casilla (formulario de presupuesto)</h3>
        <p className="text-sm text-muted-foreground">
          Es el cuadro con la casilla que sale dentro del formulario de presupuesto («Aplicar mi 15% de
          descuento de bienvenida…»). Sale en la misma web que el banner (la que elijas arriba); aquí solo cambias sus textos.
        </p>

        {/* Textos */}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void settingsAuto.flush()
          }}
          className="mt-4 grid gap-6 rounded-2xl border border-border bg-card p-6 sm:grid-cols-2"
        >
          <p className="text-xs text-muted-foreground sm:col-span-2">
            Deja un campo en blanco para usar el texto de siempre (el que ves en gris). Si cambias el 15% en
            español, cámbialo también en inglés.
          </p>
          {(
            [
              { lang: 'Español', code: 'es', label: 'labelEs', message: 'messageEs' },
              { lang: 'English', code: 'en', label: 'labelEn', message: 'messageEn' },
            ] as const
          ).map((col) => (
            <div key={col.lang} className="space-y-3">
              <h3 className="text-sm font-semibold text-muted-foreground">{col.lang}</h3>

              <div>
                <label className="mb-1 block text-xs font-medium">Texto de la casilla</label>
                <input
                  value={settings.quoteDiscount[col.label]}
                  onChange={(e) => setQuoteDiscount({ [col.label]: e.target.value })}
                  maxLength={200}
                  placeholder={translate('wa.discount', col.code)}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">
                  Frase que se añade al mensaje de WhatsApp / correo
                </label>
                <textarea
                  rows={2}
                  value={settings.quoteDiscount[col.message]}
                  onChange={(e) => setQuoteDiscount({ [col.message]: e.target.value })}
                  maxLength={200}
                  placeholder={FALLBACK_DISCOUNT_MESSAGE[col.code]}
                  className="w-full resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]"
                />
              </div>
            </div>
          ))}

          <div className="sm:col-span-2">
            <AutoSaveStatus status={settingsAuto.status} error={settingsAuto.error} />
            {settingsError && <span className="ml-3 text-sm text-destructive">{settingsError}</span>}
          </div>
        </form>
      </div>



        {/* Sección de oportunidad: dentro del descuento, activable y desactivable */}
        <div className="mt-12 border-t border-border pt-8">
          <h3 className="text-lg font-bold">Sección de oportunidad (opcional)</h3>
          <p className="text-sm text-muted-foreground">
            Una sección debajo del banner de descuento: un texto, un botón y, si quieres, un carrusel pequeño de fotos
            con ideas de para qué aprovechar la oferta. Sirve para explicar el descuento de ahora o el de mañana. Sale
            en la misma web que el descuento.
          </p>
        <p className="mt-3 rounded-xl border border-border bg-card px-4 py-3 text-xs text-muted-foreground">
          Esta sección empieza <span className="font-semibold text-foreground">oculta</span>. Prepara los textos y las
          fotos de abajo y, cuando esté lista, marca la casilla para que se vea en la web.
        </p>
        {visibilityToggle('showcase', 'Sección de oportunidad (solo se ve si «Mostrar descuento» está activado)')}
        {visibilityToggle('showcaseCarousel', 'Carrusel de fotos', 'Mostrar dentro de la sección')}
        {!settings.showcase && settings.showcaseCarousel && (
          <p className="mt-2 text-xs text-muted-foreground">
            El carrusel solo se ve si la sección está activada.
          </p>
        )}
        {settingsError && <p className="mt-2 text-sm text-destructive">{settingsError}</p>}

        <div className="mt-8">
          <h3 className="text-lg font-bold">Texto de la sección</h3>
          <p className="text-sm text-muted-foreground">
            El título, si lo dejas en blanco, usa el texto de siempre (el que ves en gris). La insignia, el texto
            descriptivo y el botón solo salen si los escribes: si dejas el botón en blanco, no sale ningún botón. El
            botón abre el formulario de presupuesto.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void settingsAuto.flush()
            }}
            className="mt-4 grid gap-6 rounded-2xl border border-border bg-card p-6 sm:grid-cols-2"
          >
            {(
              [
                {
                  lang: 'Español',
                  badge: 'badgeEs',
                  title: 'titleEs',
                  text: 'textEs',
                  cta: 'ctaEs',
                  ph: {
                    badge: 'Ej.: Hasta 2027',
                    title: 'Aprovecha la oportunidad',
                    text: 'Ej.: Úsalo para presumir de viaje, enseñar tu casa o sorprender a tu pareja con una foto desde el aire.',
                    cta: 'Ej.: ¡Aprovecha la oportunidad! (en blanco = sin botón)',
                  },
                },
                {
                  lang: 'English',
                  badge: 'badgeEn',
                  title: 'titleEn',
                  text: 'textEn',
                  cta: 'ctaEn',
                  ph: {
                    badge: 'E.g.: Until 2027',
                    title: 'Make the most of this opportunity',
                    text: 'E.g.: Use it to show off a trip, showcase your home or surprise your partner with an aerial photo.',
                    cta: 'E.g.: Take the opportunity! (blank = no button)',
                  },
                },
              ] as const
            ).map((col) => (
              <div key={col.lang} className="space-y-3">
                <h3 className="text-sm font-semibold text-muted-foreground">{col.lang}</h3>
                {(
                  [
                    { key: col.badge, label: 'Insignia (opcional)', max: SHOWCASE_LIMITS.badge, ph: col.ph.badge, area: false },
                    { key: col.title, label: 'Título', max: SHOWCASE_LIMITS.title, ph: col.ph.title, area: false },
                    { key: col.text, label: 'Texto descriptivo (opcional)', max: SHOWCASE_LIMITS.text, ph: col.ph.text, area: true },
                    { key: col.cta, label: 'Texto del botón', max: SHOWCASE_LIMITS.cta, ph: col.ph.cta, area: false },
                  ] as const
                ).map((f) => {
                  const value = settings.showcaseText[f.key]
                  const onChange = (v: string) =>
                    setSettings((prev) => ({ ...prev, showcaseText: { ...prev.showcaseText, [f.key]: v } }))
                  const cls =
                    'w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]'
                  return (
                    <div key={f.key}>
                      <label className="mb-1 flex justify-between text-xs font-medium">
                        <span>{f.label}</span>
                        <span className="text-muted-foreground">
                          {value.length}/{f.max}
                        </span>
                      </label>
                      {f.area ? (
                        <textarea
                          rows={4}
                          value={value}
                          maxLength={f.max}
                          placeholder={f.ph}
                          onChange={(e) => onChange(e.target.value)}
                          className={`${cls} resize-none`}
                        />
                      ) : (
                        <input
                          value={value}
                          maxLength={f.max}
                          placeholder={f.ph}
                          onChange={(e) => onChange(e.target.value)}
                          className={cls}
                        />
                      )}
                    </div>
                  )
                })}
              </div>
            ))}
            <div className="sm:col-span-2">
              <AutoSaveStatus status={settingsAuto.status} error={settingsAuto.error} />
            </div>
          </form>
        </div>

        <MediaManager password={pass} only="showcase" />
        </div>
      </AdminAccordion>

      {/* 4 · SERVICIOS (categorías, fotos y vídeos) */}
      <AdminAccordion
        id="admin-servicios"
        n={3}
        title={'Servicios'}
        desc={'Las categorías de servicios de la web, con sus fotos, vídeos, álbumes, precios y textos. Siempre visibles.'}
        open={isOpen('admin-servicios')}
        onToggle={() => toggleSection('admin-servicios')}
      >
        <MediaManager password={pass} only="categories" />
      </AdminAccordion>

      {/* 5 · SOBRE NOSOTROS */}
      <AdminAccordion
        id="admin-sobre"
        n={4}
        title={'Sobre Nosotros'}
        desc={'Textos y fotos de la sección «Sobre Dronesur».'}
        open={isOpen('admin-sobre')}
        onToggle={() => toggleSection('admin-sobre')}
      >
        {visibilityToggle('about', 'Sobre Nosotros')}
        <ContentPanel password={pass} show={['about']} />
      </AdminAccordion>

      {/* 6 · SOBRE EL PILOTO */}
      <AdminAccordion
        id="admin-piloto"
        n={5}
        title={'Sobre el piloto'}
        desc={'Textos y foto de la sección del piloto.'}
        open={isOpen('admin-piloto')}
        onToggle={() => toggleSection('admin-piloto')}
      >
        {visibilityToggle('pilot', 'Sobre el piloto')}
        <ContentPanel password={pass} show={['pilot']} />
      </AdminAccordion>

      {/* 6 · ZONAS DE COBERTURA */}
      <AdminAccordion
        id="admin-cobertura"
        n={6}
        title={'Zonas de cobertura'}
        desc={'La sección de zonas donde trabajas y las páginas propias de cada ciudad.'}
        open={isOpen('admin-cobertura')}
        onToggle={() => toggleSection('admin-cobertura')}
      >
        {visibilityToggle('coverage', 'Zonas de cobertura')}
        <ContentPanel password={pass} show={['cities']} />
      </AdminAccordion>

      {/* 7 · SECCIÓN LEGAL */}
      <AdminAccordion
        id="admin-legal"
        n={7}
        title={'Sección legal'}
        desc={'Información legal sobre el uso de drones. El texto es fijo: aquí solo se muestra u oculta.'}
        open={isOpen('admin-legal')}
        onToggle={() => toggleSection('admin-legal')}
      >
        {visibilityToggle('legal', 'Sección legal')}
      </AdminAccordion>

      {/* 8 · GARANTÍA LEGAL */}
      <AdminAccordion
        id="admin-garantia"
        n={8}
        title={'Garantía legal'}
        desc={'La banda dorada de garantía: cambia aquí su título y su texto, o muéstrala u ocúltala.'}
        open={isOpen('admin-garantia')}
        onToggle={() => toggleSection('admin-garantia')}
      >
        {visibilityToggle('guarantee', 'Garantía legal')}
        <ContentPanel password={pass} show={['guarantee']} />
      </AdminAccordion>

      {/* 9 · RESEÑAS */}
      <AdminAccordion
        id="admin-resenas"
        n={9}
        title={'Reseñas de clientes'}
        desc={'Opiniones que se ven en la web: añade, edita, aprueba o borra, y controla el límite que puede enviar el público.'}
        open={isOpen('admin-resenas')}
        onToggle={() => toggleSection('admin-resenas')}
      >
        {visibilityToggle('reviews', 'Reseñas de clientes')}
      <div className="mt-6">
        {!showForm && (
          <button
            onClick={startAdd}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--gold)] px-5 py-2.5 text-sm font-semibold text-[var(--gold-foreground)] transition hover:bg-[var(--gold-soft)]"
          >
            <Plus className="h-4 w-4" />
            {t('admin.add')}
          </button>
        )}

        {showForm && (
          <form onSubmit={save} className="rounded-2xl border border-border bg-card p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium" htmlFor="a-name">
                  {t('admin.name')}
                </label>
                <input
                  id="a-name"
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium" htmlFor="a-role">
                  {t('admin.role')}
                </label>
                <input
                  id="a-role"
                  value={draft.role}
                  onChange={(e) => setDraft({ ...draft, role: e.target.value })}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]"
                />
              </div>
            </div>

            <div className="mt-4">
              <label className="mb-1.5 block text-sm font-medium" htmlFor="a-date">
                Fecha de la reseña
              </label>
              <input
                id="a-date"
                type="date"
                max={new Date().toISOString().slice(0, 10)}
                value={draft.date ?? ''}
                onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)] sm:w-60"
              />
              <p className="mt-1.5 text-xs text-muted-foreground">
                Pon el día real en que el cliente te escribió la opinión. La web muestra
                «Hace X días» calculado desde esta fecha. Si lo dejas vacío, se usa hoy.
              </p>
            </div>

            <div className="mt-4">
              <label className="mb-1.5 block text-sm font-medium">{t('admin.rating')}</label>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setDraft({ ...draft, rating: n })}
                    aria-label={`${n}`}
                  >
                    <Star
                      className={`h-6 w-6 transition ${
                        n <= draft.rating
                          ? 'fill-[var(--gold)] text-[var(--gold)]'
                          : 'text-muted-foreground/40'
                      }`}
                    />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, rating: 0 })}
                  className={`ml-3 rounded-full border px-3 text-xs font-semibold transition ${
                    draft.rating === 0
                      ? 'border-[var(--gold)] text-gold'
                      : 'border-border text-muted-foreground hover:bg-muted'
                  }`}
                >
                  Sin estrellas
                </button>
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Pon estrellas solo si la persona te dio una puntuación. Si te escribió un mensaje
                sin puntuar, déjalo «Sin estrellas»: no inventes una nota por ella.
              </p>
            </div>

            <div className="mt-4">
              <label className="mb-1.5 block text-sm font-medium" htmlFor="a-text">
                {t('admin.text')}
              </label>
              <textarea
                id="a-text"
                rows={3}
                value={draft.text}
                onChange={(e) => setDraft({ ...draft, text: e.target.value })}
                className="w-full resize-none rounded-lg border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]"
              />
            </div>

            <div className="mt-5 flex gap-2">
              <button
                type="submit"
                className="rounded-full bg-[var(--gold)] px-5 py-2.5 text-sm font-semibold text-[var(--gold-foreground)] transition hover:bg-[var(--gold-soft)]"
              >
                {t('admin.save')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowForm(false)
                  setEditingId(null)
                  setDraft(EMPTY)
                }}
                className="rounded-full border border-border px-5 py-2.5 text-sm font-semibold transition hover:bg-muted"
              >
                {t('admin.cancel')}
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="mt-8 space-y-3">
        {reviews.length === 0 && (
          <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            {t('admin.empty')}
          </p>
        )}
        {reviews.map((r) => (
          <div
            key={r.id}
            className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-start sm:justify-between"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold">{r.name}</p>
                {r.approved === false && (
                  <span className="rounded-full bg-[var(--gold)] px-2 py-0.5 text-[10px] font-bold text-[var(--gold-foreground)]">
                    PENDIENTE
                  </span>
                )}
                <span className="flex">
                  {Array.from({ length: r.rating }).map((_, i) => (
                    <Star key={i} className="h-3.5 w-3.5 fill-[var(--gold)] text-[var(--gold)]" />
                  ))}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                {r.role}
                {r.createdAt ? `${r.role ? ' · ' : ''}${new Date(r.createdAt).toLocaleDateString('es-ES')}` : ''}
              </p>
              <p className="mt-1.5 whitespace-pre-line text-sm text-foreground/90">{r.text}</p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              {r.approved === false && (
                <button
                  onClick={() => approveReview(r.id, true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--gold)] px-3 py-1.5 text-xs font-semibold text-[var(--gold-foreground)] transition hover:bg-[var(--gold-soft)]"
                >
                  Aprobar
                </button>
              )}
              <button
                onClick={() => startEdit(r)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold transition hover:bg-muted"
              >
                <Pencil className="h-3.5 w-3.5" />
                {t('admin.edit')}
              </button>
              <button
                onClick={() => deleteReview(r.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-destructive/40 px-3 py-1.5 text-xs font-semibold text-destructive transition hover:bg-destructive/10"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t('admin.delete')}
              </button>
            </div>
          </div>
        ))}
      </div>

      {reviewsError && <p className="mt-2 text-sm text-destructive">{reviewsError}</p>}


        <ReviewLimitsPanel password={pass} />
      </AdminAccordion>

      {/* 10 · CONTACTO (solicitudes de presupuesto) */}
      <AdminAccordion
        id="admin-contacto"
        n={10}
        title={'Contacto'}
        desc={'Las solicitudes «Te contactamos nosotros» que llegan desde el formulario de presupuesto (contacto, hora preferida y detalles). Siempre visible.'}
        open={isOpen('admin-contacto')}
        onToggle={() => toggleSection('admin-contacto')}
      >
        <QuotesPanel password={pass} />
      </AdminAccordion>

      {/* 11 · VISITAS (por provincia) */}
      <AdminAccordion
        id="admin-visitas"
        n={11}
        title={'Visitas'}
        desc={'Quién entra a la web, agrupado por provincia (solo quien acepta las cookies de estadísticas).'}
        open={isOpen('admin-visitas')}
        onToggle={() => toggleSection('admin-visitas')}
      >
        <VisitsPanel password={pass} />
      </AdminAccordion>

      {/* 12 · CARTELES Y ENLACES (dronesur.es/cartel1...) */}
      <AdminAccordion
        id="admin-enlaces"
        n={12}
        title={'Carteles y enlaces'}
        desc={'Direcciones cortas para carteles, tarjetas y QR, con su contador de aperturas. Siempre visible.'}
        open={isOpen('admin-enlaces')}
        onToggle={() => toggleSection('admin-enlaces')}
      >
        <LinksPanel password={pass} />
      </AdminAccordion>

      {/* 13 · BOTÓN DE ADMIN EN LA WEB */}
      <AdminAccordion
        id="admin-boton"
        n={13}
        title={'Mostrar botón de admin en la web'}
        desc={'Muestra u oculta el enlace «Admin» que sale al final de la web (en el pie). Por defecto está oculto.'}
        open={isOpen('admin-boton')}
        onToggle={() => toggleSection('admin-boton')}
      >
        <div className="mt-4 rounded-2xl border border-border bg-card p-5">
          <p className="text-sm font-bold">Enlace «Admin» en el pie de la web</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Si lo muestras, cualquiera verá el enlace, pero para entrar sigue haciendo falta la contraseña. El cambio
            puede tardar hasta 1 minuto en verse en la web.
          </p>
          <div
            role="radiogroup"
            aria-label="Mostrar u ocultar el botón de admin"
            className="mt-4 grid max-w-xs grid-cols-2 gap-1 rounded-full border border-border bg-muted p-1"
          >
            {(
              [
                { value: true, label: 'Mostrar' },
                { value: false, label: 'Ocultar' },
              ] as const
            ).map((opt) => {
              const active = settings.adminLink === opt.value
              return (
                <button
                  key={opt.label}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => !active && saveSettings({ ...settings, adminLink: opt.value })}
                  disabled={settingsSaving}
                  className={`rounded-full px-3 py-2.5 text-sm font-semibold transition disabled:opacity-60 ${
                    active ? 'bg-[var(--gold)] text-[var(--gold-foreground)] shadow' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Ahora mismo está{' '}
            <span className="font-semibold text-foreground">{settings.adminLink ? 'visible' : 'oculto'}</span>.{' '}
            {settingsSaving ? 'Guardando…' : settingsSaved ? 'Guardado ✓' : ''}
          </p>
        </div>
      </AdminAccordion>
      </div>
    </main>
    </div>
  )
}
