'use client'

import { useCallback, useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, Check, Copy, ExternalLink, Film, Loader2, Pencil, Plus, Trash2, X, GripVertical } from 'lucide-react'
import { LEGAL } from '@/lib/legal'
import { LINK_LIMITS, MAX_LINK_MEDIA, slugify, type CampaignLink, type LinkMedia, type LinkMode } from '@/lib/campaign-links'
import { uploadToCloudinaryDetailed } from '@/lib/cloudinary'
import { HourlyStats } from '@/components/hourly-stats'
import { MAX_LINK_TOTAL, SHARED_CAROUSELS, type SharedCarouselId } from '@/lib/shared-carousels'
import { checkFile } from '@/lib/media-admin'
import { optimizeImage } from '@/lib/site-content'
import { videoPosterUrl } from '@/lib/media-url'
import { UploadAccountSwitch, useUploadTarget } from '@/components/cloudinary-target'
import { AccountBadge } from '@/components/account-counts'
import { useDragSort } from '@/lib/use-drag-sort'
import { DropZone, UploadBar } from '@/components/drop-zone'
import { AutoSaveStatus, flushAllAutosaves, useAutoSave } from '@/lib/use-autosave'

// Panel del admin: «Carteles y enlaces».
// Crea direcciones cortas (dronesur.es/cartel1) para carteles, tarjetas y QR. Cada una puede llevar directo a la
// web o enseñar antes una página de aviso con la oferta. Habla con /api/links (solo admin).

type Row = CampaignLink & { scans: number; visits: number }

type Draft = {
  isNew: boolean
  slug: string
  name: string
  mode: LinkMode
  target: string
  active: boolean
  title: { es: string; en: string }
  text: { es: string; en: string }
  button: { es: string; en: string }
  media: LinkMedia[]
  carousels: SharedCarouselId[]
}

// Carruseles de la web que se pueden reutilizar, con cuántas fotos/vídeos tienen (lo calcula /api/links).
type CarouselInfo = { id: SharedCarouselId; label: string; hint: string; count: number }
const DEFAULT_CAROUSELS: CarouselInfo[] = SHARED_CAROUSELS.map((c) => ({ ...c, count: 0 }))

const EMPTY_DRAFT: Draft = {
  isNew: true,
  slug: '',
  name: '',
  mode: 'redirect',
  target: '/',
  active: true,
  title: { es: '', en: '' },
  text: { es: '', en: '' },
  button: { es: '', en: '' },
  media: [],
  carousels: [],
}

const inputClass =
  'w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)] disabled:opacity-60'
const primaryButton =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--gold)] px-3.5 py-2 text-sm font-semibold text-[var(--gold-foreground)] transition hover:bg-[var(--gold-soft)] disabled:opacity-60'
const secondaryButton =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold transition hover:bg-muted disabled:opacity-60'

const RANGES = [7, 30, 90]

function publicUrl(slug: string) {
  return `https://${LEGAL.web}/${slug}`
}

// Lleva el guardado automático de UN enlace. Se monta con key = dirección del enlace, así cada uno parte de lo que
// ya tiene guardado (nunca guarda nada solo por abrirlo). Mientras se sube una foto o vídeo no cambia el contenido.
function DraftAutoSave({
  draft,
  save,
}: {
  draft: Draft
  save: (d: Draft, opts: { keepalive: boolean }) => Promise<string | null>
}) {
  const { status, error } = useAutoSave({ value: draft, save })
  return <AutoSaveStatus status={status} error={error} />
}

export function LinksPanel({ password }: { password: string }) {
  const [days, setDays] = useState(30)
  const [rows, setRows] = useState<Row[] | null>(null)
  const [carouselInfo, setCarouselInfo] = useState<CarouselInfo[]>(DEFAULT_CAROUSELS)
  const [hourOpen, setHourOpen] = useState(false) // «Día y hora»: se carga solo al abrirlo
  const [hourSlug, setHourSlug] = useState('') // vacío = todos los enlaces
  const [hourTick, setHourTick] = useState(0) // sube tras reiniciar, para que las horas se recarguen
  const [loadError, setLoadError] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [copied, setCopied] = useState('')
  const [uploading, setUploading] = useState<{ name: string; percent: number } | null>(null)
  const [mediaError, setMediaError] = useState('')
  const target = useUploadTarget()
  const sort = useDragSort((from, to) =>
    setDraft((d) => {
      if (!d) return d
      const a = d.media.findIndex((m) => m.url === from)
      const b = d.media.findIndex((m) => m.url === to)
      if (a < 0 || b < 0) return d
      const media = [...d.media]
      media.splice(b, 0, ...media.splice(a, 1))
      return { ...d, media }
    }),
  )

  const load = useCallback(async () => {
    setLoadError('')
    try {
      const res = await fetch(`/api/links?days=${days}`, { cache: 'no-store', headers: { 'x-admin-password': password } })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(json?.error || 'No se pudieron cargar los enlaces.')
      setRows(json.links as Row[])
      if (Array.isArray(json.carousels)) setCarouselInfo(json.carousels as CarouselInfo[])
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'No se pudieron cargar los enlaces.')
    }
  }, [days, password])

  useEffect(() => {
    void load()
  }, [load])

  const call = async (payload: unknown, keepalive = false): Promise<string | null> => {
    try {
      const res = await fetch('/api/links', {
        method: 'POST',
        keepalive,
        headers: { 'Content-Type': 'application/json', 'x-admin-password': password },
        body: JSON.stringify(payload),
      })
      const json = await res.json().catch(() => null)
      return res.ok ? null : json?.error || 'No se pudo guardar.'
    } catch {
      return 'Error de conexión. Inténtalo de nuevo.'
    }
  }

  const save = async () => {
    if (!draft) return
    const slug = slugify(draft.slug)
    if (!slug) {
      setFormError('Escribe la dirección del enlace (por ejemplo cartel1).')
      return
    }
    setSaving(true)
    setFormError('')
    const error = await call({ action: 'save', isNew: draft.isNew, link: { ...draft, slug } })
    setSaving(false)
    if (error) {
      setFormError(error)
      return
    }
    if (draft.isNew) {
      // Recién creado: se queda abierto para seguir editando, y desde aquí se guarda solo.
      setDraft({ ...draft, isNew: false, slug })
    } else {
      setDraft(null)
    }
    void load()
  }

  // Guardado automático de un enlace que ya existe (cada cambio se guarda solo, sin pulsar nada).
  const autosaveLink = async (d: Draft, opts: { keepalive: boolean }): Promise<string | null> =>
    call({ action: 'save', isNew: false, link: { ...d, slug: slugify(d.slug) } }, opts.keepalive)

  // Cerrar el editor: antes se guarda lo pendiente y se recarga la lista.
  const closeEditor = async () => {
    setSaving(true)
    await flushAllAutosaves()
    setSaving(false)
    setDraft(null)
    setFormError('')
    void load()
  }

  const toggleActive = async (row: Row) => {
    const error = await call({ action: 'save', isNew: false, link: { ...row, active: !row.active } })
    if (error) setLoadError(error)
    void load()
  }

  const remove = async (row: Row) => {
    if (!window.confirm(`¿Borrar el enlace «${row.slug}»? Los carteles que ya tengan este enlace darán «página no encontrada».`)) return
    const error = await call({ action: 'delete', slug: row.slug })
    if (error) setLoadError(error)
    void load()
  }

  const resetOne = async (row: Row) => {
    if (
      !window.confirm(
        `¿Poner a 0 el recuento de «${row.slug}»?\n\nSe borran sus aperturas y las visitas que trajo a la web. No se puede deshacer.`,
      )
    )
      return
    const error = await call({ action: 'reset', slug: row.slug })
    if (error) setLoadError(error)
    setHourTick((t) => t + 1)
    void load()
  }

  const resetAll = async () => {
    if (
      !window.confirm(
        '¿Poner a 0 el recuento de TODOS los enlaces?\n\nSe borran las aperturas y las visitas por cartel de todos. No se puede deshacer.',
      )
    )
      return
    const error = await call({ action: 'reset' })
    if (error) setLoadError(error)
    setHourTick((t) => t + 1)
    void load()
  }

  const copy = async (slug: string) => {
    try {
      await navigator.clipboard.writeText(publicUrl(slug))
      setCopied(slug)
      setTimeout(() => setCopied((c) => (c === slug ? '' : c)), 1800)
    } catch {
      window.prompt('Copia este enlace:', publicUrl(slug))
    }
  }

  const edit = (row: Row) =>
    setDraft({
      isNew: false,
      slug: row.slug,
      name: row.name,
      mode: row.mode,
      target: row.target,
      active: row.active,
      title: { ...row.title },
      text: { ...row.text },
      button: { ...row.button },
      media: row.media ? row.media.map((m) => ({ ...m })) : [],
      carousels: row.carousels ? [...row.carousels] : [],
    })

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => (d ? { ...d, [key]: value } : d))
  const setLoc = (key: 'title' | 'text' | 'button', lang: 'es' | 'en', value: string) =>
    setDraft((d) => (d ? { ...d, [key]: { ...d[key], [lang]: value } } : d))

  // Sube fotos y vídeos al carrusel de la página de aviso (a Cloudinary, con el salto automático entre cuentas).
  const addMedia = async (files: FileList | File[] | null) => {
    if (!files || files.length === 0 || !draft) return
    setMediaError('')
    let count = draft.media.length
    for (const file of Array.from(files)) {
      const problem = checkFile(file, 'normal')
      if (problem) {
        setMediaError(problem)
        break
      }
      if (count >= MAX_LINK_MEDIA) {
        setMediaError(`El carrusel admite hasta ${MAX_LINK_MEDIA} fotos o vídeos.`)
        break
      }
      setUploading({ name: file.name, percent: 0 })
      try {
        const result = await uploadToCloudinaryDetailed(file, 'auto', (percent) => setUploading({ name: file.name, percent }))
        const item: LinkMedia = { url: result.url, type: result.resourceType === 'video' ? 'video' : 'image' }
        setDraft((d) => (d && d.media.length < MAX_LINK_MEDIA ? { ...d, media: [...d.media, item] } : d))
        count += 1
      } catch (e) {
        setMediaError(e instanceof Error ? e.message : 'No se pudo subir el archivo.')
        break
      }
    }
    setUploading(null)
  }

  const moveMedia = (index: number, delta: number) =>
    setDraft((d) => {
      if (!d) return d
      const to = index + delta
      if (to < 0 || to >= d.media.length) return d
      const media = [...d.media]
      ;[media[index], media[to]] = [media[to], media[index]]
      return { ...d, media }
    })

  const toggleCarousel = (id: SharedCarouselId) =>
    setDraft((d) =>
      d ? { ...d, carousels: d.carousels.includes(id) ? d.carousels.filter((c) => c !== id) : [...d.carousels, id] } : d,
    )

  const removeMedia = (index: number) =>
    setDraft((d) => (d ? { ...d, media: d.media.filter((_, i) => i !== index) } : d))

  const max = Math.max(1, ...(rows ?? []).map((r) => r.scans))

  return (
    <div className="mt-6 space-y-6">
      <div className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">
        <p>
          Crea una dirección corta para cada cartel, tarjeta o QR, por ejemplo{' '}
          <span className="font-mono text-foreground">{LEGAL.web}/cartel1</span>, y así sabes cuál te trae más gente.
          Cada enlace puede <strong className="text-foreground">ir directo a la web</strong> o{' '}
          <strong className="text-foreground">enseñar antes una página de aviso</strong> que explica la oferta del
          cartel y tiene un botón a la web. Esa página solo la ve quien entra por el enlace.
        </p>
      </div>

      {loadError && <p className="text-sm text-destructive">{loadError}</p>}

      {!draft && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            className={primaryButton}
            onClick={() => {
              setFormError('')
              setDraft({ ...EMPTY_DRAFT })
            }}
          >
            <Plus className="h-4 w-4" /> Nuevo enlace
          </button>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <button type="button" className={secondaryButton} onClick={() => void resetAll()}>
              Reiniciar todos
            </button>
            Aperturas de los últimos
            {RANGES.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setDays(n)}
                className={`rounded-full px-3 py-1 font-semibold transition ${
                  days === n ? 'bg-[var(--gold)] text-[var(--gold-foreground)]' : 'border border-border hover:bg-muted'
                }`}
              >
                {n} días
              </button>
            ))}
          </div>
        </div>
      )}

      {draft && (
        <div className="rounded-2xl border border-[var(--gold)]/50 bg-card p-5">
          <h3 className="text-base font-bold">{draft.isNew ? 'Nuevo enlace' : `Editar «${draft.slug}»`}</h3>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium">Dirección</label>
              <div className="flex items-center gap-1.5">
                <span className="shrink-0 text-sm text-muted-foreground">{LEGAL.web}/</span>
                <input
                  value={draft.slug}
                  onChange={(e) => set('slug', e.target.value)}
                  onBlur={() => set('slug', slugify(draft.slug))}
                  disabled={!draft.isNew}
                  maxLength={30}
                  placeholder="cartel1"
                  className={`${inputClass} font-mono`}
                />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {draft.isNew
                  ? 'Solo letras sin tilde, números y guiones. Después no se puede cambiar (el cartel ya impreso dejaría de funcionar).'
                  : 'La dirección no se puede cambiar, para que los carteles ya impresos sigan funcionando.'}
              </p>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">Nombre (solo para ti)</label>
              <input
                value={draft.name}
                onChange={(e) => set('name', e.target.value)}
                maxLength={LINK_LIMITS.name}
                placeholder="Cartel de bares, calle Mayor"
                className={inputClass}
              />
            </div>
          </div>

          <fieldset className="mt-5">
            <legend className="mb-2 text-sm font-medium">¿Qué pasa cuando alguien lo abre?</legend>
            <div className="grid gap-3 md:grid-cols-2">
              {(
                [
                  ['redirect', 'Ir directo', 'Va a la web sin enseñar nada antes.'],
                  ['landing', 'Mostrar una página de aviso', 'Explica la oferta del cartel y tiene un botón a la web.'],
                ] as const
              ).map(([value, label, hint]) => (
                <label
                  key={value}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-sm transition ${
                    draft.mode === value ? 'border-[var(--gold)] bg-[var(--gold)]/10' : 'border-border hover:bg-muted/50'
                  }`}
                >
                  <input
                    type="radio"
                    name="link-mode"
                    checked={draft.mode === value}
                    onChange={() => set('mode', value)}
                    className="mt-1 accent-[var(--gold)]"
                  />
                  <span>
                    <span className="block font-semibold">{label}</span>
                    <span className="block text-xs text-muted-foreground">{hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="mt-5">
            <label className="mb-1.5 block text-sm font-medium">A dónde lleva</label>
            <input
              value={draft.target}
              onChange={(e) => set('target', e.target.value)}
              maxLength={LINK_LIMITS.target}
              className={`${inputClass} font-mono`}
              placeholder="/"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              <span className="font-mono">/</span> es la portada normal (sin la oferta). <span className="font-mono">/ual</span>{' '}
              es la portada con la oferta: ponla en los carteles de la universidad. También puedes poner otra página
              de la web, por ejemplo <span className="font-mono">/servicios/eventos</span> o{' '}
              <span className="font-mono">/ual/servicios/eventos</span>.
            </p>
          </div>

          {draft.mode === 'landing' && (
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium">Título (español)</label>
                <input
                  value={draft.title.es}
                  onChange={(e) => setLoc('title', 'es', e.target.value)}
                  maxLength={LINK_LIMITS.title}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium">Título (inglés)</label>
                <input
                  value={draft.title.en}
                  onChange={(e) => setLoc('title', 'en', e.target.value)}
                  maxLength={LINK_LIMITS.title}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium">Texto de la oferta (español)</label>
                <textarea
                  value={draft.text.es}
                  onChange={(e) => setLoc('text', 'es', e.target.value)}
                  maxLength={LINK_LIMITS.text}
                  rows={5}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium">Texto de la oferta (inglés)</label>
                <textarea
                  value={draft.text.en}
                  onChange={(e) => setLoc('text', 'en', e.target.value)}
                  maxLength={LINK_LIMITS.text}
                  rows={5}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium">Texto del botón (español)</label>
                <input
                  value={draft.button.es}
                  onChange={(e) => setLoc('button', 'es', e.target.value)}
                  maxLength={LINK_LIMITS.button}
                  placeholder="Ir a la web principal"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium">Texto del botón (inglés)</label>
                <input
                  value={draft.button.en}
                  onChange={(e) => setLoc('button', 'en', e.target.value)}
                  maxLength={LINK_LIMITS.button}
                  placeholder="Go to the main site"
                  className={inputClass}
                />
              </div>
              <div className="md:col-span-2">
                <p className="mb-1.5 text-sm font-medium">
                  Reutilizar carruseles de la web <span className="font-normal text-muted-foreground">(opcional)</span>
                </p>
                <div className="space-y-2">
                  {carouselInfo.map((c) => {
                    const checked = draft.carousels.includes(c.id)
                    return (
                      <label
                        key={c.id}
                        className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 text-sm transition hover:bg-muted/50 has-[:checked]:border-[var(--gold)]"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCarousel(c.id)}
                          className="mt-0.5 h-4 w-4 accent-[var(--gold)]"
                        />
                        <span>
                          <span className="font-medium">{c.label}</span>
                          <span className="text-muted-foreground">
                            {' '}
                            · {c.count} {c.count === 1 ? 'foto o vídeo' : 'fotos y vídeos'}
                          </span>
                          <span className="block text-xs text-muted-foreground">{c.hint}</span>
                          {checked && c.count === 0 && (
                            <span className="block text-xs text-destructive">
                              Ahora mismo ese carrusel está vacío, así que no se verá nada de él en esta página.
                            </span>
                          )}
                        </span>
                      </label>
                    )
                  })}
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  No se copian: se usan los originales, así que si cambias ese carrusel en la web, esta página se actualiza sola.
                  Salen después de las fotos propias de este cartel (máximo {MAX_LINK_TOTAL} en total). Se guardan solas.
                </p>
              </div>
              <DropZone
                accept="image/*,video/*"
                multiple
                what="una foto o un vídeo"
                disabled={!!uploading || draft.media.length >= MAX_LINK_MEDIA}
                onFiles={(files) => void addMedia(files)}
                onReject={setMediaError}
                label="Suelta las fotos o vídeos aquí"
                className="rounded-xl md:col-span-2"
              >
                <label className="mb-1.5 block text-sm font-medium">
                  Fotos y vídeos propios de este cartel <span className="font-normal text-muted-foreground">(opcional)</span>
                </label>
                <div className="mb-2">
                  <UploadAccountSwitch askable={false} />
                </div>
                {draft.media.length > 0 && (
                  <ul className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {draft.media.map((m, i) => {
                      const thumb = m.type === 'video' ? videoPosterUrl(m.url, 300) : optimizeImage(m.url, 300)
                      return (
                        <li
                          key={m.url}
                          data-sort-key={m.url}
                          className={`overflow-hidden rounded-xl border border-border bg-background transition ${sort.itemClass(m.url)}`}
                        >
                          <div className="relative aspect-[4/3] bg-muted">
                            {thumb ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={thumb} alt="" className="h-full w-full object-cover" />
                            ) : (
                              <Film className="absolute inset-0 m-auto h-6 w-6 text-muted-foreground" />
                            )}
                            {m.type === 'video' && (
                              <span className="absolute left-1.5 top-1.5 rounded bg-black/65 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                Vídeo
                              </span>
                            )}
                            <span className="absolute bottom-1.5 left-1.5 rounded bg-black/65 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                              {i + 1}
                            </span>
                            <AccountBadge url={m.url} className="absolute right-1.5 top-1.5" />
                          </div>
                          <div className="flex items-center justify-between gap-1 p-1.5">
                            <div className="flex gap-1">
                              <button
                                type="button"
                                {...sort.handleProps(m.url)}
                                aria-label={`Arrastrar para cambiar el orden (puesto ${i + 1})`}
                                title="Mantén pulsado y arrastra"
                                className="cursor-grab touch-none select-none rounded-md border border-border p-1 text-muted-foreground active:cursor-grabbing"
                              >
                                <GripVertical className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveMedia(i, -1)}
                                disabled={i === 0}
                                aria-label="Mover antes"
                                className="rounded-md border border-border p-1 transition hover:bg-muted disabled:opacity-30"
                              >
                                <ArrowUp className="h-3.5 w-3.5 -rotate-90" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveMedia(i, 1)}
                                disabled={i === draft.media.length - 1}
                                aria-label="Mover después"
                                className="rounded-md border border-border p-1 transition hover:bg-muted disabled:opacity-30"
                              >
                                <ArrowDown className="h-3.5 w-3.5 -rotate-90" />
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeMedia(i)}
                              aria-label="Quitar"
                              className="rounded-md border border-border p-1 text-destructive transition hover:bg-muted"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
                <label
                  className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-border px-4 py-5 text-center text-sm font-semibold transition hover:border-[var(--gold)] hover:text-gold ${
                    uploading || draft.media.length >= MAX_LINK_MEDIA ? 'pointer-events-none opacity-60' : ''
                  }`}
                >
                  {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Plus className="h-5 w-5" />}
                  {uploading
                    ? `Subiendo ${uploading.name} · ${uploading.percent}%${target && !target.ask ? ` · Cloudinary ${target.number}` : ''}`
                    : 'Arrastra aquí fotos o vídeos, o pulsa para elegirlos'}
                  {uploading && (
                    <span className="mt-1 w-full max-w-xs">
                      <UploadBar percent={uploading.percent} />
                    </span>
                  )}
                  <input
                    type="file"
                    accept="image/*,video/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      void addMedia(e.target.files)
                      e.target.value = ''
                    }}
                  />
                </label>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Hasta {MAX_LINK_MEDIA}. Fotos de hasta 10 MB y vídeos de hasta 100 MB. Se muestran en este orden y pasan
                  solos (los vídeos van sin sonido). Se guardan solas.
                </p>
                {mediaError && <p className="mt-2 text-sm text-destructive">{mediaError}</p>}
              </DropZone>

              <p className="text-xs text-muted-foreground md:col-span-2">
                Si dejas el inglés vacío, esa versión mostrará el texto en español. Escribe solo ofertas que puedas
                cumplir: lo que pones aquí es una promesa pública.
              </p>
            </div>
          )}

          <label className="mt-5 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={draft.active}
              onChange={(e) => set('active', e.target.checked)}
              className="h-4 w-4 accent-[var(--gold)]"
            />
            Enlace activo (si lo desactivas, quien lo abra verá «página no encontrada»)
          </label>

          {formError && <p className="mt-4 text-sm text-destructive">{formError}</p>}

          {draft.isNew ? (
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <button type="button" className={primaryButton} onClick={() => void save()} disabled={saving || !!uploading}>
                {saving ? 'Creando…' : 'Crear enlace'}
              </button>
              <button
                type="button"
                className={secondaryButton}
                onClick={() => {
                  setDraft(null)
                  setFormError('')
                }}
                disabled={saving}
              >
                Cancelar
              </button>
              <span className="text-xs text-muted-foreground">
                Al crearlo, todo lo que cambies después se guarda solo.
              </span>
            </div>
          ) : (
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button type="button" className={primaryButton} onClick={() => void closeEditor()} disabled={saving || !!uploading}>
                {saving ? 'Guardando…' : 'Cerrar'}
              </button>
              {/* key = dirección: cada enlace empieza con su propio «último guardado» */}
              <DraftAutoSave key={draft.slug} draft={draft} save={autosaveLink} />
            </div>
          )}
        </div>
      )}

      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-base font-bold">Tus enlaces</h3>
          <span className="text-sm text-muted-foreground">{rows ? `${rows.length}` : 'Cargando...'}</span>
        </div>

        {rows && rows.length === 0 && (
          <p className="mt-4 text-sm text-muted-foreground">
            Todavía no has creado ninguno. Pulsa «Nuevo enlace» para crear el primero.
          </p>
        )}

        <ul className="mt-4 divide-y divide-border">
          {rows?.map((row) => (
            <li key={row.slug} className="py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="break-all font-mono text-sm font-semibold">
                    {LEGAL.web}/{row.slug}
                    {!row.active && (
                      <span className="ml-2 rounded-full bg-muted px-2 py-0.5 font-sans text-[11px] font-medium text-muted-foreground">
                        Desactivado
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {row.name !== row.slug ? `${row.name} · ` : ''}
                    {row.mode === 'landing' ? 'Página de aviso' : 'Va directo'} → <span className="font-mono">{row.target}</span>
                  </p>
                </div>
                <div className="text-right text-xs text-muted-foreground">
                  <p>
                    <span className="text-base font-bold tabular-nums text-foreground">{row.scans}</span> aperturas
                  </p>
                  <p>
                    <span className="font-semibold tabular-nums text-foreground">{row.visits}</span> visitas a la web
                  </p>
                </div>
              </div>

              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-[var(--gold)]"
                  style={{ width: `${row.scans === 0 ? 0 : Math.max(3, Math.round((row.scans / max) * 100))}%` }}
                />
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className={secondaryButton} onClick={() => void copy(row.slug)}>
                  {copied === row.slug ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied === row.slug ? 'Copiado' : 'Copiar enlace'}
                </button>
                <a
                  href={`/${row.slug}?prueba=1`}
                  target="_blank"
                  rel="noopener"
                  className={secondaryButton}
                  title="Se abre sin contar como visita"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Probar
                </a>
                <button type="button" className={secondaryButton} onClick={() => edit(row)}>
                  <Pencil className="h-3.5 w-3.5" /> Editar
                </button>
                <button type="button" className={secondaryButton} onClick={() => void resetOne(row)}>
                  Reiniciar
                </button>
                <button type="button" className={secondaryButton} onClick={() => void toggleActive(row)}>
                  {row.active ? 'Desactivar' : 'Activar'}
                </button>
                <button
                  type="button"
                  className={`${secondaryButton} text-destructive`}
                  onClick={() => void remove(row)}
                  aria-label={`Borrar ${row.slug}`}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Borrar
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {!draft && (
        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold">Día y hora de las aperturas</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Cuándo se abren los carteles y cuándo llegan visitas a la web desde ellos (hora de Madrid). Usa el periodo
                de «Aperturas de los últimos» de arriba.
              </p>
            </div>
            <button
              type="button"
              className={secondaryButton}
              onClick={() => setHourOpen((o) => !o)}
              aria-expanded={hourOpen}
            >
              {hourOpen ? 'Ocultar' : 'Ver por hora'}
            </button>
          </div>
          {hourOpen && (
            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="hour-link" className="text-sm font-medium">
                  Enlace
                </label>
                <select
                  id="hour-link"
                  value={hourSlug}
                  onChange={(e) => setHourSlug(e.target.value)}
                  className={`${inputClass} max-w-xs`}
                >
                  <option value="">Todos los enlaces</option>
                  {rows?.map((r) => (
                    <option key={r.slug} value={r.slug}>
                      {r.name} ({r.slug})
                    </option>
                  ))}
                </select>
              </div>
              <HourlyStats password={password} kind="links" days={days} slug={hourSlug || undefined} reloadKey={hourTick} />
            </div>
          )}
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        <strong>Aperturas</strong> = las veces que alguien ha abierto el enlace (escaneando el QR o escribiéndolo). No
        se guarda ninguna IP ni dato de la persona, y no cuenta robots ni la vista de «Probar».{' '}
        <strong>Visitas a la web</strong> = las que además han llegado a la web y han aceptado las cookies de
        estadísticas, así que siempre serán menos. Para comparar carteles, fíjate en las aperturas.
      </p>
    </div>
  )
}
