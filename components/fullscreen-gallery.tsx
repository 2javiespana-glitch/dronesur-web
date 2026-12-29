'use client'

/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Box, ChevronLeft, ChevronRight, Globe, Play, X } from 'lucide-react'
import { PanoramaViewer } from '@/components/panorama-viewer'
import { Model3DViewer } from '@/components/model-3d-viewer'
import { EmbedViewer } from '@/components/embed-viewer'
import { VideoControls } from '@/components/video-controls'
import { useDialogFocus } from '@/lib/use-dialog-focus'
import { albumVideoUrl, photoUrl, thumbUrl, videoPosterUrl, videoThumbUrl } from '@/lib/media-url'

export type FullscreenItem = {
  id: string
  url: string
  type: 'image' | 'video' | 'panorama' | 'model3d' | 'embed'
  alt: string
}

// Vídeo con controles propios: los del navegador tienen un botón que abre SU pantalla completa, donde no se ven
// las miniaturas. Si la copia Full HD de Cloudinary tarda o falla, se usa el archivo original.
function Video({ url, es, raised }: { url: string; es: boolean; raised: boolean }) {
  const transformed = albumVideoUrl(url)
  const [useOriginal, setUseOriginal] = useState(false)
  const [playing, setPlaying] = useState(false)
  const started = useRef(false)
  const ref = useRef<HTMLVideoElement>(null)
  const src = useOriginal ? url : transformed

  useEffect(() => {
    if (src === url) return
    const timer = setTimeout(() => !started.current && setUseOriginal(true), 6000)
    return () => clearTimeout(timer)
  }, [src, url])

  const toggle = () => {
    const v = ref.current
    if (!v) return
    if (v.muted && !v.paused) v.muted = false // arrancó sin sonido por el navegador: el primer toque lo activa
    else if (v.paused) {
      v.muted = false
      void v.play().catch(() => {})
    } else v.pause()
  }

  return (
    <div className="relative h-full w-full">
      <video
        ref={ref}
        src={src}
        poster={videoPosterUrl(url, 1280)}
        playsInline
        preload="auto"
        onClick={toggle}
        onLoadedMetadata={() => {
          started.current = true
        }}
        onCanPlay={() => {
          const v = ref.current
          if (!v || !v.paused || v.currentTime > 0) return
          // Con sonido si el navegador lo permite; si no, empieza sin sonido.
          void v.play().catch(() => {
            v.muted = true
            void v.play().catch(() => {})
          })
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEmptied={() => setPlaying(false)}
        onError={() => setUseOriginal(true)}
        className="h-full w-full object-contain"
      />
      {!playing && (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="rounded-full bg-black/50 p-4">
            <Play className="h-8 w-8 fill-white text-white" />
          </span>
        </span>
      )}

      <VideoControls
        videoRef={ref}
        es={es}
        className={raised ? 'bottom-[calc(3.75rem+env(safe-area-inset-bottom))]' : 'bottom-[env(safe-area-inset-bottom)]'}
      />
    </div>
  )
}

// Pantalla completa como la galería del móvil: el archivo en grande y, abajo, las miniaturas para ir pasando.
export function FullscreenGallery({
  items,
  index,
  onIndex,
  onClose,
  es,
}: {
  items: FullscreenItem[]
  index: number
  onIndex: (i: number) => void
  onClose: () => void
  es: boolean
}) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const stripRef = useRef<HTMLDivElement>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)
  useDialogFocus(true, dialogRef)
  const count = items.length
  const current = items[Math.min(index, count - 1)]
  const go = (step: number) => onIndex((index + step + count) % count)

  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [])

  // La pantalla completa (sin pestañas ni barra de tareas) la pide quien abre la galería. Aquí: si se sale de
  // ella con Esc, se cierra la galería; y al cerrar la galería, se sale.
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    let entered = !!document.fullscreenElement
    const onChange = () => {
      if (document.fullscreenElement === document.documentElement) entered = true
      else if (entered && !document.fullscreenElement) closeRef.current()
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => {
      document.removeEventListener('fullscreenchange', onChange)
      if (document.fullscreenElement === document.documentElement) void document.exitFullscreen().catch(() => {})
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.target instanceof HTMLInputElement) return // las flechas mueven la barra del vídeo
      else if (e.key === 'ArrowLeft') go(-1)
      else if (e.key === 'ArrowRight') go(1)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  useEffect(() => {
    const strip = stripRef.current
    const btn = strip?.querySelector<HTMLElement>('[data-active="true"]')
    if (!strip || !btn) return
    strip.scrollTo({ left: btn.offsetLeft - (strip.clientWidth - btn.clientWidth) / 2, behavior: 'smooth' })
  }, [index])

  const swipeable = current.type === 'image' || current.type === 'video'
  const arrow =
    'absolute top-1/2 z-10 hidden -translate-y-1/2 rounded-full bg-black/40 p-2 text-white transition hover:bg-black/70 sm:block'

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={es ? 'Galería a pantalla completa' : 'Fullscreen gallery'}
      className="fixed inset-x-0 top-0 z-[100] h-[100dvh] bg-black"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between px-4 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))] text-white drop-shadow-[0_0_3px_black]">
        <span className="text-sm font-semibold tabular-nums">
          {index + 1} / {count}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label={es ? 'Cerrar' : 'Close'}
          className="pointer-events-auto rounded-full bg-black/40 p-2 transition hover:bg-black/70"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div
        className="absolute inset-0"
        onTouchStart={(e) => {
          const t = e.touches[0]
          // Con dos dedos (zoom) o sobre un 360°/3D no se cambia de foto.
          touch.current = swipeable && e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null
        }}
        onTouchEnd={(e) => {
          const start = touch.current
          touch.current = null
          if (!start || count < 2) return
          const dx = e.changedTouches[0].clientX - start.x
          const dy = e.changedTouches[0].clientY - start.y
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1)
        }}
      >
        {/* Fotos y vídeos ocupan toda la pantalla; en 360°/3D se deja hueco abajo para no tapar sus botones */}
        <div
          key={current.id}
          className={`absolute inset-x-0 top-0 flex items-center justify-center ${!swipeable && count > 1 ? 'bottom-16' : 'bottom-0'}`}
        >
          {current.type === 'image' ? (
            <img src={photoUrl(current.url, 2000)} alt={current.alt} className="h-full w-full object-contain" />
          ) : current.type === 'video' ? (
            <Video url={current.url} es={es} raised={count > 1} />
          ) : current.type === 'panorama' ? (
            <PanoramaViewer url={current.url} />
          ) : current.type === 'model3d' ? (
            <Model3DViewer url={current.url} label={current.alt} />
          ) : (
            <EmbedViewer url={current.url} label={current.alt} />
          )}
        </div>
        {count > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} aria-label={es ? 'Anterior' : 'Previous'} className={`${arrow} left-3`}>
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button type="button" onClick={() => go(1)} aria-label={es ? 'Siguiente' : 'Next'} className={`${arrow} right-3`}>
              <ChevronRight className="h-6 w-6" />
            </button>
          </>
        )}
      </div>

      {count > 1 && (
        <div ref={stripRef} className="absolute inset-x-0 bottom-0 z-20 flex gap-1.5 overflow-x-auto px-3 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] [scrollbar-width:none]">
          {items.map((item, i) => (
            <button
              key={item.id}
              type="button"
              data-active={i === index}
              onClick={() => onIndex(i)}
              aria-label={`${i + 1} / ${count}`}
              className={`relative h-11 w-11 shrink-0 overflow-hidden rounded-md border-2 bg-black transition first:ml-auto last:mr-auto ${
                i === index ? 'border-[var(--gold)]' : 'border-white/60'
              }`}
            >
              {item.type === 'video' ? (
                <>
                  <img src={videoThumbUrl(item.url) ?? undefined} alt="" loading="lazy" className="h-full w-full object-cover" />
                  <Play className="absolute inset-0 m-auto h-4 w-4 fill-white text-white" />
                </>
              ) : item.type === 'image' || item.type === 'panorama' ? (
                <>
                  <img src={thumbUrl(item.url)} alt="" loading="lazy" className="h-full w-full object-cover" />
                  {item.type === 'panorama' && <Globe className="absolute bottom-1 left-1 h-3.5 w-3.5 text-white" />}
                </>
              ) : (
                <Box className="m-auto h-5 w-5 text-white" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body,
  )
}
