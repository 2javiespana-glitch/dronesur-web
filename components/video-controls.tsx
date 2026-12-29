'use client'

import { useEffect, useState, type RefObject } from 'react'
import { Maximize2, Pause, PictureInPicture2, Play } from 'lucide-react'

const SPEEDS = [1, 1.25, 1.5, 2, 0.5]
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

// Barra de los vídeos: play, avance, velocidad, imagen en imagen y (si se pasa onFullscreen) pantalla completa.
// Sin botón de sonido ni de descarga.
export function VideoControls({
  videoRef,
  es,
  onFullscreen,
  className = '',
}: {
  videoRef: RefObject<HTMLVideoElement | null>
  es: boolean
  onFullscreen?: () => void
  className?: string
}) {
  const [state, setState] = useState({ playing: false, time: 0, duration: 0, speed: 1 })
  const [canPip, setCanPip] = useState(false)

  useEffect(() => {
    setCanPip(!!document.pictureInPictureEnabled)
    const v = videoRef.current
    if (!v) return
    const sync = () =>
      setState({ playing: !v.paused, time: v.currentTime, duration: v.duration || 0, speed: v.playbackRate })
    const events = ['play', 'pause', 'timeupdate', 'durationchange', 'ratechange', 'emptied']
    events.forEach((e) => v.addEventListener(e, sync))
    sync()
    return () => events.forEach((e) => v.removeEventListener(e, sync))
  }, [videoRef])

  const toggle = () => {
    const v = videoRef.current
    if (!v) return
    if (v.paused) {
      v.muted = false
      void v.play().catch(() => {})
    } else v.pause()
  }

  return (
    // Tocar o arrastrar aquí no cambia de vídeo.
    <div
      className={`absolute inset-x-0 z-10 flex items-center gap-3 px-4 py-2 text-white drop-shadow-[0_0_3px_black] ${className}`}
      onTouchStart={(e) => e.stopPropagation()}
    >
      <button type="button" onClick={toggle} aria-label={state.playing ? (es ? 'Pausar' : 'Pause') : es ? 'Reproducir' : 'Play'} className="p-1">
        {state.playing ? <Pause className="h-5 w-5 fill-white" /> : <Play className="h-5 w-5 fill-white" />}
      </button>
      <span className="text-xs tabular-nums">{clock(state.time)}</span>
      <input
        type="range"
        min={0}
        max={state.duration}
        step={0.1}
        value={state.time}
        onChange={(e) => {
          if (videoRef.current) videoRef.current.currentTime = Number(e.target.value)
        }}
        aria-label={es ? 'Posición del vídeo' : 'Video position'}
        className="h-6 min-w-0 flex-1 accent-[var(--gold)]"
      />
      <span className="text-xs tabular-nums">{clock(state.duration)}</span>
      <button
        type="button"
        onClick={() => {
          if (videoRef.current) videoRef.current.playbackRate = SPEEDS[(SPEEDS.indexOf(state.speed) + 1) % SPEEDS.length]
        }}
        aria-label={es ? 'Velocidad de reproducción' : 'Playback speed'}
        title={es ? 'Velocidad de reproducción' : 'Playback speed'}
        className="min-w-10 p-1 text-xs font-semibold tabular-nums"
      >
        {state.speed}x
      </button>
      {canPip && (
        <button
          type="button"
          onClick={() => void videoRef.current?.requestPictureInPicture().catch(() => {})}
          aria-label={es ? 'Imagen en imagen' : 'Picture in picture'}
          title={es ? 'Imagen en imagen' : 'Picture in picture'}
          className="p-1"
        >
          <PictureInPicture2 className="h-5 w-5" />
        </button>
      )}
      {onFullscreen && (
        <button
          type="button"
          onClick={onFullscreen}
          aria-label={es ? 'Pantalla completa' : 'Fullscreen'}
          title={es ? 'Pantalla completa' : 'Fullscreen'}
          className="p-1"
        >
          <Maximize2 className="h-5 w-5" />
        </button>
      )}
    </div>
  )
}
