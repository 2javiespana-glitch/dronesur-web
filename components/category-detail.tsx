'use client'

/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Box,
  Maximize2,
  Folder as FolderIcon,
  Globe,
  Play,
} from 'lucide-react'
import { useSite } from '@/components/site-provider'
import { useQuote } from '@/components/quote-modal'
import { WhatsAppIcon } from '@/components/icons'
import { DEFAULT_INCLUDE_KEYS, type Category } from '@/lib/content'
import type { MediaItem } from '@/lib/media-admin'
import { useLocalePath } from '@/components/use-locale-path'
import { albumVideoUrl, photoUrl, thumbUrl, videoPosterUrl, videoThumbUrl } from '@/lib/media-url'
import { PanoramaViewer } from '@/components/panorama-viewer'
import { Model3DViewer } from '@/components/model-3d-viewer'
import { EmbedViewer } from '@/components/embed-viewer'
import { VideoControls } from '@/components/video-controls'
import { FullscreenGallery } from '@/components/fullscreen-gallery'
import { OwnershipNotice } from '@/components/content-notice'

type GalleryKind = 'image' | 'video' | 'panorama' | 'model3d' | 'embed'
type GalleryItem = { id: string; url: string; type: GalleryKind; alt?: string; altEn?: string }
type Album = { id: string; category: string; title: string; createdAt: number }
type Folder = { id: string; title: string; items: GalleryItem[] }

// Imagen pequeña para representar cada elemento (null = no hay, se muestra un icono).
function previewOf(item: GalleryItem): string | null {
  if (item.type === 'video') return videoThumbUrl(item.url)
  if (item.type === 'panorama') return thumbUrl(item.url)
  if (item.type === 'image') return thumbUrl(item.url)
  return null
}

function kindLabel(type: GalleryKind, es: boolean) {
  if (type === 'video') return es ? 'Vídeo' : 'Video'
  if (type === 'panorama') return es ? 'Foto 360°' : '360° photo'
  if (type === 'model3d') return es ? 'Modelo 3D' : '3D model'
  if (type === 'embed') return es ? 'Contenido interactivo' : 'Interactive content'
  return es ? 'Imagen' : 'Image'
}

function toKind(type?: string): GalleryKind {
  if (type === 'image' || type === 'panorama' || type === 'model3d' || type === 'embed') return type
  return 'video' // los elementos antiguos sin tipo eran vídeos
}

function toGalleryItem(m: MediaItem): GalleryItem {
  return { id: m.id, url: m.url, type: toKind(m.type), alt: m.alt, altEn: m.altEn }
}

// Ordena las fotos/vídeos y álbumes de UNA categoría (los sueltos, y los de cada álbum).
function buildGallery(allMedia: MediaItem[], allAlbums: Album[], slug: string) {
  const forCategory = allMedia.filter((m) => m.category === slug)
  return {
    custom: forCategory.map(toGalleryItem),
    looseItems: forCategory.filter((m) => !m.albumId).map(toGalleryItem),
    albums: allAlbums.filter((a) => a.category === slug),
    mediaByAlbum: forCategory.reduce<Record<string, GalleryItem[]>>((acc, m) => {
      if (m.albumId) acc[m.albumId] = [...(acc[m.albumId] ?? []), toGalleryItem(m)]
      return acc
    }, {}),
  }
}

// ¿El dispositivo es táctil (móvil o tableta)? null hasta que se sabe: así el servidor y el navegador pintan lo mismo
// al principio y no hay avisos de hidratación.
function useCoarsePointer(): boolean | null {
  const [coarse, setCoarse] = useState<boolean | null>(null)
  useEffect(() => {
    setCoarse(window.matchMedia('(pointer: coarse)').matches)
  }, [])
  return coarse
}

// Vídeo de un álbum.
// · Ordenador: sin franjas negras (la ventana toma la forma del vídeo) y empieza solo, con sonido si el navegador deja.
// · Móvil/tableta: se ve la miniatura y, al tocarla, se abre la galería a pantalla completa.
// En ordenador, al pasar el ratón sale la barra propia; su pantalla completa abre la galería con miniaturas.
// Se pide la copia Full HD que prepara Cloudinary; si en STALL_MS no ha empezado a llegar (Cloudinary aún la está
// preparando y la petición se queda esperando sin dar error), o si da error, se cambia al archivo original, que
// Cloudinary sirve al momento. Sin esto el vídeo se quedaba cargando más de un minuto.
const STALL_MS = 6000

function AlbumVideo({ url, es, paused, onExpand }: { url: string; es: boolean; paused: boolean; onExpand: () => void }) {
  const transformed = albumVideoUrl(url)
  const canFallback = transformed !== url
  const coarse = useCoarsePointer()
  const [useOriginal, setUseOriginal] = useState(false)
  const [playing, setPlaying] = useState(false)
  const started = useRef(false)
  const autoTried = useRef(false)
  const ref = useRef<HTMLVideoElement>(null)

  const fallBack = () => {
    if (useOriginal || !canFallback) return
    autoTried.current = false
    setUseOriginal(true)
  }

  useEffect(() => {
    if (useOriginal || !canFallback) return
    const timer = setTimeout(() => {
      if (!started.current) fallBack()
    }, STALL_MS)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useOriginal, canFallback])

  // Ordenador: empieza solo (sin sonido) en cuanto puede.
  const autoPlay = () => {
    const v = ref.current
    if (coarse !== false || !v || !v.paused || autoTried.current) return
    autoTried.current = true
    v.muted = false
    void v.play().catch(() => {
      v.muted = true
      void v.play().catch(() => {})
    })
  }
  useEffect(() => {
    if (coarse === false && (ref.current?.readyState ?? 0) >= 3) autoPlay()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coarse])

  // Con la pantalla completa abierta, el vídeo pequeño se para (y en ordenador sigue al cerrarla).
  useEffect(() => {
    const v = ref.current
    if (!v) return
    if (paused) v.pause()
    else if (coarse === false && autoTried.current) void v.play().catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused])

  return (
    <>
    <video
      ref={ref}
      src={useOriginal ? url : transformed}
      poster={videoPosterUrl(url, 1280)}
      onLoadedMetadata={() => {
        started.current = true
      }}
      onLoadedData={() => {
        started.current = true
      }}
      onCanPlay={autoPlay}
      onPlay={() => setPlaying(true)}
      onPause={() => setPlaying(false)}
      onEmptied={() => setPlaying(false)}
      onClick={(e) => {
        const v = e.currentTarget
        if (coarse) onExpand()
        else if (v.muted && !v.paused) v.muted = false
        else if (v.paused) void v.play().catch(() => {})
        else v.pause()
      }}
      onError={fallBack}
      className="block max-h-[78vh] w-auto max-w-full cursor-pointer"
      loop={coarse === false}
      playsInline
      preload={coarse ? 'metadata' : 'auto'}
    />
    {!playing && coarse && (
      <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <span className="rounded-full bg-black/50 p-4">
          <Play className="h-8 w-8 fill-white text-white" />
        </span>
      </span>
    )}
    {coarse === false && (
      <VideoControls
        videoRef={ref}
        es={es}
        onFullscreen={onExpand}
        className="bottom-0 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100"
      />
    )}
    </>
  )
}

// initialMedia / initialAlbums llegan ya desde el servidor: así las fotos (y su descripción) están en el
// HTML que lee Google, en vez de aparecer solo después de cargar la página.
export function CategoryDetail({
  category,
  initialMedia,
  initialAlbums,
}: {
  category: Category
  initialMedia?: MediaItem[]
  initialAlbums?: Album[]
}) {
  const { t, tl, lang } = useSite()
  const es = lang === 'es'
  const localePath = useLocalePath()
  const { open } = useQuote()
  const [index, setIndex] = useState(0)
  const [gallery] = useState(() =>
    buildGallery(initialMedia ?? [], initialAlbums ?? [], category.slug),
  )
  const { custom, looseItems, albums, mediaByAlbum } = gallery
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null)
  const stripRef = useRef<HTMLDivElement>(null)
  const [fullscreen, setFullscreen] = useState(false)
  const touchX = useRef<number | null>(null)

  // La pantalla completa se pide en el mismo clic (si se pide después, el navegador puede rechazarla).
  // Se pone toda la página, y la galería la cubre. El iPhone no lo permite: allí solo ocupa la página.
  const openGallery = () => {
    void document.documentElement.requestFullscreen?.().catch(() => {})
    setFullscreen(true)
  }

  // La descripción de una foto en el idioma de la página (la del otro idioma si falta).
  const altOf = (item: GalleryItem) => (lang === 'en' ? item.altEn || item.alt || '' : item.alt || '')

  // Las fotos, vídeos y álbumes de esta categoría llegan ya leídos desde el servidor (initialMedia e
  // initialAlbums), siempre al día. Antes, además, se volvían a pedir TODOS los de la web al abrir la
  // página (dos peticiones más, con la lista completa); ya no hace falta. Cuando se cambia de
  // categoría, la página se vuelve a montar con sus datos (ver key={slug} en las páginas).

  const folders: Folder[] = [
    ...(looseItems.length > 0 ? [{ id: '__general__', title: 'General', items: looseItems }] : []),
    ...albums.map((a) => ({ id: a.id, title: a.title, items: mediaByAlbum[a.id] ?? [] })),
  ]
  const hasFolders = folders.length > 0
  const selectedFolder = folders.find((f) => f.id === selectedFolderId) ?? null

  // Si todavía no has subido nada para esta categoría, se muestran las fotos de ejemplo.
  const fallback: GalleryItem[] = (category.gallery.length ? category.gallery : [category.image]).map(
    (url, i) => ({ id: `static-${i}`, url, type: 'image' as const }),
  )

  // Qué se ve en el visor grande: el álbum elegido, o (si no hay álbumes en absoluto)
  // el comportamiento de siempre: lo que hayas subido suelto, o si no, las fotos de ejemplo.
  const items = hasFolders ? selectedFolder?.items ?? [] : custom.length > 0 ? custom : fallback
  const current = items[Math.min(index, Math.max(items.length - 1, 0))]

  const next = () => setIndex((i) => (i + 1) % items.length)
  const prev = () => setIndex((i) => (i - 1 + items.length) % items.length)

  // La miniatura de lo que se está viendo se centra sola en la tira de abajo (solo en horizontal: la página no se mueve).
  useEffect(() => {
    const strip = stripRef.current
    const btn = strip?.querySelector<HTMLElement>('[data-active="true"]')
    if (!strip || !btn) return
    strip.scrollTo({ left: btn.offsetLeft - (strip.clientWidth - btn.clientWidth) / 2, behavior: 'smooth' })
  }, [index, selectedFolderId])

  // Flechas a los lados del visor (si hay más de un elemento).
  const arrows =
    items.length > 1 ? (
      <>
        <button
          onClick={prev}
          className="absolute left-3 top-1/2 z-10 -translate-y-1/2 rounded-full border border-white/30 bg-black/40 p-2 text-white backdrop-blur-sm transition hover:bg-black/70"
          aria-label={t('hero.prev')}
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button
          onClick={next}
          className="absolute right-3 top-1/2 z-10 -translate-y-1/2 rounded-full border border-white/30 bg-black/40 p-2 text-white backdrop-blur-sm transition hover:bg-black/70"
          aria-label={t('hero.next')}
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </>
    ) : null

  // Los puntos con «tick»: primero los «de siempre» que estén marcados en el admin y después los propios
  // de la categoría. Por defecto no hay ninguno marcado.
  const ownIncludes = category.includes ? (lang === 'en' ? category.includes.en : category.includes.es) : []
  const defaultKeys = category.defaultIncludes ?? []
  const included: string[] = [
    ...DEFAULT_INCLUDE_KEYS.filter((key) => defaultKeys.includes(key)).map((key) => t(key)),
    ...ownIncludes,
  ]

  return (
    <main className="mx-auto max-w-7xl px-4 pb-20 pt-24 sm:px-6 lg:px-8">
      <Link
        href={localePath('/#servicios')}
        className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition hover:text-gold"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('cat.back')}
      </Link>

      <div className="mt-6 flex flex-col gap-10">
        {/* Galería: en móvil va primero; en ordenador va debajo del texto y a todo el ancho */}
        <div className="order-1 lg:order-2">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            {t('cat.gallery')}
          </h2>

          {/* Carpetas (álbumes): solo aparecen si has creado alguna desde el admin */}
          {hasFolders && (
            <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {folders.map((f) => {
                const coverItem = f.items[0]
                const cover = coverItem ? previewOf(coverItem) : null
                const isSelected = selectedFolderId === f.id
                return (
                  <button
                    key={f.id}
                    onClick={() => {
                      setSelectedFolderId(f.id)
                      setIndex(0)
                    }}
                    className={`group relative flex flex-col overflow-hidden rounded-xl border-2 bg-muted text-left transition ${
                      isSelected ? 'border-[var(--gold)]' : 'border-border hover:border-[var(--gold)]/50'
                    }`}
                  >
                    <div className="relative aspect-video w-full bg-black/20">
                      {cover ? (
                        <img
                          src={cover}
                          alt={coverItem ? altOf(coverItem) : ''}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <FolderIcon className="h-8 w-8 text-muted-foreground" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-black/20 transition group-hover:bg-black/10" />
                    </div>
                    <div className="flex items-center gap-1.5 px-2.5 py-2">
                      <FolderIcon className="h-3.5 w-3.5 shrink-0 text-gold" />
                      <span className="truncate text-xs font-semibold">{f.title}</span>
                      <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">
                        {f.items.length}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          )}

          {/* Al entrar en una carpeta: aviso de que el contenido es propio y no se puede usar sin permiso */}
          {selectedFolder && <OwnershipNotice en={!es} variant="album" className="mb-4" />}

          {/* Visor grande: si hay carpetas pero no se ha elegido ninguna, se pide elegir */}
          {hasFolders && !selectedFolder ? (
            <div className="flex aspect-[4/3] items-center justify-center rounded-2xl border border-dashed border-border text-center text-sm text-muted-foreground">
              {es ? 'Elige un álbum arriba para ver sus fotos y vídeos' : 'Choose an album above to see its photos and videos'}
            </div>
          ) : items.length === 0 ? (
            <div className="flex aspect-[4/3] items-center justify-center rounded-2xl border border-dashed border-border text-center text-sm text-muted-foreground">
              {es ? 'Este álbum todavía no tiene contenido' : 'This album has no content yet'}
            </div>
          ) : (
            <>
              {current.type === 'video' || current.type === 'image' ? (
                // Fotos y vídeos: la ventana toma la forma del propio archivo (sin franjas negras ni recortes).
                <div
                  key={current.id}
                  className="group relative mx-auto w-fit max-w-full overflow-hidden rounded-2xl border border-border"
                  onTouchStart={
                    current.type === 'image' ? (e) => void (touchX.current = e.touches[0]?.clientX ?? null) : undefined
                  }
                  onTouchEnd={
                    current.type === 'image'
                      ? (e) => {
                          const start = touchX.current
                          touchX.current = null
                          const end = e.changedTouches[0]?.clientX
                          if (start === null || end === undefined || items.length < 2) return
                          if (end - start < -50) next()
                          else if (end - start > 50) prev()
                        }
                      : undefined
                  }
                >
                  {current.type === 'video' ? (
                    <AlbumVideo url={current.url} es={es} paused={fullscreen} onExpand={openGallery} />
                  ) : (
                    <img
                      src={photoUrl(current.url, 2000) || '/placeholder.svg'}
                      alt={altOf(current) || `${tl(category.title)} ${index + 1}`}
                      onClick={openGallery}
                      className="block max-h-[78vh] w-auto max-w-full cursor-zoom-in"
                    />
                  )}
                  {arrows}
                  <button
                    type="button"
                    onClick={openGallery}
                    aria-label={es ? 'Ver a pantalla completa' : 'View fullscreen'}
                    className="absolute right-3 top-3 z-10 rounded-full border border-white/30 bg-black/40 p-2 text-white backdrop-blur-sm transition hover:bg-black/70"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                // 360°, 3D e interactivos: necesitan una ventana de tamaño fijo para poder girar y acercar.
                <div className="relative aspect-video max-h-[78vh] w-full overflow-hidden rounded-2xl border border-border bg-black">
                  {current.type === 'panorama' ? (
                    <div key={current.id} className="absolute inset-0">
                      <PanoramaViewer url={current.url} />
                    </div>
                  ) : current.type === 'model3d' ? (
                    <div key={current.id} className="absolute inset-0">
                      <Model3DViewer url={current.url} label={tl(category.title)} />
                    </div>
                  ) : (
                    <div key={current.id} className="absolute inset-0">
                      <EmbedViewer url={current.url} label={tl(category.title)} />
                    </div>
                  )}
                  {arrows}
                </div>
              )}

              {(current.type === 'panorama' || current.type === 'model3d') && (
                <p className="mt-2 text-center text-xs text-muted-foreground">
                  {es
                    ? 'Arrastra para girar · rueda del ratón o pellizco para acercar'
                    : 'Drag to rotate · mouse wheel or pinch to zoom'}
                  {current.type === 'panorama' &&
                    (es
                      ? ' · cambia el tipo de vista (planeta, globo…) abajo'
                      : ' · switch the view type (planet, globe…) below')}
                </p>
              )}

              {/* Tira de miniaturas deslizable, como la galería del iPhone */}
              {items.length > 1 && (
                <div ref={stripRef} className="relative mt-3 flex snap-x gap-3 overflow-x-auto pb-2">
                  {items.map((item, i) => {
                    const thumb = previewOf(item)
                    return (
                      <button
                        key={item.id}
                        data-active={i === index}
                        onClick={() => setIndex(i)}
                        className={`relative aspect-video h-16 shrink-0 snap-start overflow-hidden rounded-lg border-2 bg-muted transition sm:h-20 lg:h-24 ${
                          i === index ? 'border-[var(--gold)]' : 'border-transparent opacity-70 hover:opacity-100'
                        }`}
                        aria-label={`${kindLabel(item.type, es)} ${i + 1}`}
                      >
                        {thumb && (
                          <img
                            src={thumb}
                            alt={altOf(item)}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover"
                          />
                        )}
                        {item.type === 'video' && (
                          <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                            <Play className="h-5 w-5 fill-white text-white" />
                          </span>
                        )}
                        {item.type === 'panorama' && (
                          <span className="absolute bottom-1 left-1 inline-flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-bold text-white">
                            <Globe className="h-3 w-3" />
                            360°
                          </span>
                        )}
                        {(item.type === 'model3d' || item.type === 'embed') && (
                          <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/40 text-white">
                            <Box className="h-5 w-5" />
                            <span className="text-[10px] font-bold">
                              {item.type === 'model3d' ? '3D' : es ? 'Interactivo' : 'Interactive'}
                            </span>
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {fullscreen && items.length > 0 && (
          <FullscreenGallery
            items={items.map((item, i) => ({ ...item, alt: altOf(item) || `${tl(category.title)} ${i + 1}` }))}
            index={Math.min(index, items.length - 1)}
            onIndex={setIndex}
            onClose={() => setFullscreen(false)}
            es={es}
          />
        )}

        {/* Info */}
        <div className="order-2 lg:order-1 lg:max-w-3xl">
          {/* Insignia de precio: solo si has puesto uno en el admin. */}
          {tl(category.price).trim() && (
            <span className="inline-block rounded-full bg-[var(--gold)] px-4 py-1.5 text-sm font-bold text-[var(--gold-foreground)]">
              {tl(category.price)}
            </span>
          )}
          <h1 className={`${tl(category.price).trim() ? 'mt-4 ' : ''}text-3xl font-extrabold sm:text-4xl`}>{tl(category.title)}</h1>
          <p className="mt-5 whitespace-pre-line leading-relaxed text-muted-foreground">
            {tl(category.description)}
          </p>

          {included.length > 0 && (
            <ul className="mt-7 space-y-3">
              {included.map((line) => (
                <li key={line} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--gold)] text-[var(--gold-foreground)]">
                    <Check className="h-4 w-4" />
                  </span>
                  <span className="text-sm text-foreground/90">{line}</span>
                </li>
              ))}
            </ul>
          )}

          <button
            onClick={() => open({ service: tl(category.title), discount: true })}
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-[#25D366] px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-[#1ebe5b]"
          >
            <WhatsAppIcon className="h-5 w-5" />
            {t('cat.quote')}
          </button>
        </div>
      </div>
    </main>
  )
}
