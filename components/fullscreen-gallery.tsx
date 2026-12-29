'use client'

/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Box, ChevronLeft, ChevronRight, Globe, Play, X } from 'lucide-react'
import { PanoramaViewer } from '@/components/panorama-viewer'
import { Model3DViewer } from '@/components/model-3d-viewer'
import { EmbedViewer } from '@/components/embed-viewer'
import { useDialogFocus } from '@/lib/use-dialog-focus'
import { albumVideoUrl, photoUrl, thumbUrl, videoPosterUrl, videoThumbUrl } from '@/lib/media-url'

export type FullscreenItem = {
  id: string
  url: string
  type: 'image' | 'video' | 'panorama' | 'model3d' | 'embed'
  alt: string
}

// Si la copia Full HD de Cloudinary tarda o falla, se usa el archivo original (igual que en el visor pequeño).
function Video({ url }: { url: string }) {
  const transformed = albumVideoUrl(url)
  const [useOriginal, setUseOriginal] = useState(false)
  const started = useRef(false)
  const ref = useRef<HTMLVideoElement>(null)
  const src = useOriginal ? url : transformed

  useEffect(() => {
    if (src === url) return
    const timer = setTimeout(() => !started.current && setUseOriginal(true), 6000)
    return () => clearTimeout(timer)
  }, [src, url])

  return (
    <video
      ref={ref}
      src={src}
      poster={videoPosterUrl(url, 1280)}
      controls
      playsInline
      preload="auto"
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
      onError={() => setUseOriginal(true)}
      className="max-h-full max-w-full"
    />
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.target instanceof HTMLVideoElement) return // las flechas adelantan el vídeo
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
    'absolute top-1/2 z-10 hidden -translate-y-1/2 rounded-full bg-white/10 p-2 text-white transition hover:bg-white/25 sm:block'

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={es ? 'Galería a pantalla completa' : 'Fullscreen gallery'}
      className="fixed inset-x-0 top-0 z-[100] flex h-[100dvh] flex-col bg-black pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]"
    >
      <div className="flex items-center justify-between px-4 py-2 text-white">
        <span className="text-sm font-semibold tabular-nums">
          {index + 1} / {count}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label={es ? 'Cerrar' : 'Close'}
          className="rounded-full bg-white/10 p-2 transition hover:bg-white/25"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div
        className="relative min-h-0 flex-1"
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
        <div key={current.id} className="absolute inset-0 flex items-center justify-center">
          {current.type === 'image' ? (
            <img src={photoUrl(current.url, 2000)} alt={current.alt} className="max-h-full max-w-full" />
          ) : current.type === 'video' ? (
            <Video url={current.url} />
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
        <div ref={stripRef} className="relative flex shrink-0 gap-1.5 overflow-x-auto px-3 py-3 [scrollbar-width:none]">
          {items.map((item, i) => (
            <button
              key={item.id}
              type="button"
              data-active={i === index}
              onClick={() => onIndex(i)}
              aria-label={`${i + 1} / ${count}`}
              className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-md border-2 bg-white/10 transition first:ml-auto last:mr-auto sm:h-16 sm:w-16 ${
                i === index ? 'border-[var(--gold)]' : 'border-transparent opacity-60'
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
