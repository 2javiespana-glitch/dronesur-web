'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, ChevronDown, ChevronLeft, ChevronRight, Pause, Play, Volume2, VolumeX } from 'lucide-react'
import { useSite } from '@/components/site-provider'
import { useA11y } from '@/components/accessibility-provider'
import { useLocalePath } from '@/components/use-locale-path'
import type { VideoItem } from '@/lib/content'
import { MOBILE_VIDEO_WIDTH, playableVideoUrl, videoPosterUrl } from '@/lib/media-url'
import { cachedVideo, fetchVideoToMemory, forgetVideo } from '@/lib/video-cache'

type HeroProps = {
  videos: VideoItem[]
  music?: string // dirección de la música (se pone desde el admin); vacío = sin música
  // A qué sección baja la flecha de abajo a la izquierda (el nombre del ancla, sin «#»). Es la que viene justo
  // después: «promociones» si la oferta está visible y «servicios» si no.
  scrollTo?: string
  // Eslogan editable desde el admin (vacío = el de siempre).
  title?: { es: string; en: string }
}

export function Hero({ videos, music, scrollTo = 'servicios', title }: HeroProps) {
  const { t, lang } = useSite()
  const heroTitle = title?.[lang === 'en' ? 'en' : 'es']?.trim() || t('hero.title')
  const localePath = useLocalePath()
  const { reduceMotion } = useA11y()
  const [index, setIndex] = useState(0)
  // Pausa del carrusel. Mientras el visitante no pulse el botón, manda su ajuste de
  // "reducir animaciones" (panel de accesibilidad o sistema operativo); si no, se reproduce como siempre.
  const [userPaused, setUserPaused] = useState<boolean | null>(null)
  const paused = userPaused ?? reduceMotion
  // En pantallas táctiles no hay "pasar el ratón": el botón aparece 3 segundos al tocar el carrusel.
  const [touchReveal, setTouchReveal] = useState(false)
  const touchTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const revealOnTouch = (e: React.PointerEvent) => {
    if (e.pointerType !== 'touch') return
    setTouchReveal(true)
    if (touchTimer.current) clearTimeout(touchTimer.current)
    touchTimer.current = setTimeout(() => setTouchReveal(false), 3000)
  }
  useEffect(
    () => () => {
      if (touchTimer.current) clearTimeout(touchTimer.current)
    },
    [],
  )
  // ready = el vídeo ya puede empezar a verse. full = ya está descargado lo suficiente
  // como para verse entero sin cortes (o ha fallado); entonces se pasa a descargar el siguiente.
  const [ready, setReady] = useState<Record<string, boolean>>({})
  const [full, setFull] = useState<Record<string, boolean>>({})
  // Id del vídeo actual si se ha quedado a medias cargando (círculo de carga a mitad de vídeo).
  const [stalledId, setStalledId] = useState<string | null>(null)
  // Vídeos que ya se han reproducido alguna vez. El círculo de carga solo sale la primera vez de cada uno.
  const [played, setPlayed] = useState<Record<string, boolean>>({})
  // Vídeos para los que la versión reducida del móvil falló: se vuelven a pedir como siempre.
  const [fullQuality, setFullQuality] = useState<Record<string, boolean>>({})
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({})
  // Algunos navegadores NO dejan arrancar un vídeo solos hasta que el visitante toca la pantalla (en iPhone, sobre
  // todo con el modo de bajo consumo). Si pasa, no se deja el círculo de carga girando para siempre: se ve la imagen
  // del vídeo con un botón de play, y el vídeo arranca solo con el primer toque en cualquier parte.
  const [autoplayBlocked, setAutoplayBlocked] = useState(false)
  const blockedRef = useRef(false)
  blockedRef.current = autoplayBlocked
  // Vídeos para los que se usa el archivo original, sin ninguna conversión (último recurso si la copia no arranca).
  const [original, setOriginal] = useState<Record<string, boolean>>({})
  const tryPlay = useCallback((el: HTMLVideoElement) => {
    try {
      const p = el.play()
      if (p && typeof p.catch === 'function') {
        p.catch((err: unknown) => {
          if ((err as { name?: string } | null)?.name === 'NotAllowedError') setAutoplayBlocked(true)
        })
      }
    } catch {}
  }, [])
  // Guardado en memoria (solo vídeo ligero del móvil, ver lib/video-cache.ts): 'pending' = descargándose,
  // 'saved' = ya está en memoria, 'network' = no se ha podido guardar y se ve directamente de internet.
  const [memState, setMemState] = useState<Record<string, 'pending' | 'saved' | 'network'>>({})
  const memAbort = useRef<Record<string, AbortController>>({})
  // true = móvil, false = escritorio, null = aún no se sabe. Solo se carga el vídeo de UNA
  // de las dos versiones (antes se cargaban las dos, aunque una estuviera oculta).
  const [isMobile, setIsMobile] = useState<boolean | null>(null)
  const [ratios, setRatios] = useState<Record<string, number>>({}) // forma (ancho/alto) de cada vídeo, para el móvil
  // true = el aparato es un móvil (pantalla táctil con el lado corto menor de 640 px), esté en
  // vertical o en horizontal. Una tablet NO cuenta como móvil. Sirve para elegir la CALIDAD del
  // vídeo: así, al girar el móvil, se sigue usando el mismo vídeo ligero (misma dirección) y el
  // navegador reutiliza lo que ya había descargado en vez de bajar otra versión más pesada.
  const [phoneDevice, setPhoneDevice] = useState(false)
  const [muted, setMuted] = useState(true)
  const [showDesktopNotice, setShowDesktopNotice] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  // Si el archivo de música no carga (enlace roto), se oculta el botón en vez de dejar uno que no hace nada.
  const [musicBroken, setMusicBroken] = useState(false)
  const hasMusic = !!music && !musicBroken

  // Solo se muestran los vídeos que has subido tú desde el admin con categoría "hero".
  // Ya no se usan las fotos de stock que trajo la plantilla de V0.
  const slideCount = videos.length

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)')
    const update = () => setIsMobile(mq.matches)
    update()
    setPhoneDevice(
      window.matchMedia('(pointer: coarse)').matches && Math.min(window.screen.width, window.screen.height) < 640,
    )
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])

  // Aviso de "optimizado para ordenador", solo en móvil y solo una vez por visita.
  useEffect(() => {
    const isMobile = window.matchMedia('(max-width: 640px)').matches
    const alreadyShown = sessionStorage.getItem('dronesur_desktop_notice')
    if (isMobile && !alreadyShown) {
      setShowDesktopNotice(true)
      sessionStorage.setItem('dronesur_desktop_notice', '1')
    }
  }, [])

  const next = useCallback(
    () => setIndex((i) => (i + 1) % slideCount),
    [slideCount],
  )
  const prev = useCallback(
    () => setIndex((i) => (i - 1 + slideCount) % slideCount),
    [slideCount],
  )

  const safeIndex = slideCount > 0 ? index % slideCount : 0
  const current = videos[safeIndex]

  // Botón hacia la categoría del vídeo que se está viendo (si ese vídeo tiene una enlazada en el admin).
  const catLink = current?.link
  const catName = catLink ? ((lang === 'en' ? catLink.title.en : catLink.title.es) || catLink.title.es) : ''
  const catButton = (className: string) =>
    catLink ? (
      <Link
        key={current.id}
        href={localePath(`/servicios/${catLink.slug}`)}
        className={`animate-fade-up inline-flex min-w-0 max-w-full items-center gap-2 rounded-full border border-[var(--gold)] bg-black/50 font-semibold text-white shadow-lg backdrop-blur-sm transition hover:bg-[var(--gold)] hover:text-[var(--gold-foreground)] ${className}`}
      >
        <span className="truncate">
          {lang === 'en' ? 'View' : 'Ver'} {catName}
        </span>
        <ArrowRight className="h-3.5 w-3.5 shrink-0" />
      </Link>
    ) : null
  // El círculo de carga solo sale la PRIMERA vez que se carga un vídeo. Una vez que ya se ha visto, nunca vuelve
  // a salir: si al volver a él el navegador tarda un instante en recuperar el principio, se queda la imagen
  // quieta un momento, sin el círculo ensuciando la portada.
  const loading =
    !!current &&
    !autoplayBlocked &&
    !played[current.id] &&
    ((!ready[current.id] && !full[current.id]) || stalledId === current.id)

  // Cola de descarga: primero el vídeo actual, luego el siguiente, el siguiente...
  // Un vídeo solo empieza a descargarse cuando los que van antes ya terminaron, con una excepción: el
  // SIGUIENTE empieza en cuanto el actual ya se puede ver (así está listo antes de que le toque).
  // Como mucho se descargan dos a la vez, sin pelearse por la conexión.
  // IMPORTANTE: un vídeo que ya empezó a cargarse se queda cargado hasta que se cierra la página. Antes,
  // al avanzar, la cola le quitaba el enlace y el navegador tiraba lo descargado (había que volver a bajarlo
  // y salía el círculo de carga al pasar a él).
  const started = useRef<Record<string, boolean>>({})
  const canLoad = (i: number) => {
    const id = videos[i].id
    if (started.current[id]) return true
    const offset = (i - safeIndex + slideCount) % slideCount
    let ok = true
    for (let o = 0; o < offset && ok; o++) {
      const v = videos[(safeIndex + o) % slideCount]
      ok = o === offset - 1 ? !!(ready[v.id] || full[v.id]) : !!full[v.id]
    }
    if (ok) started.current[id] = true
    return ok
  }

  // Dirección real del vídeo (la reducida de 1280 px en móvil).
  const lightNow = !!isMobile || phoneDevice
  const urlOf = (v: VideoItem) =>
    original[v.id] ? v.url : playableVideoUrl(v.url, lightNow && !fullQuality[v.id] ? MOBILE_VIDEO_WIDTH : undefined)
  // ¿Se guarda este vídeo en memoria? Solo el ligero del móvil.
  const keepInMemory = (v: VideoItem) => lightNow && !fullQuality[v.id] && !original[v.id]

  // Vídeos en memoria: cuando le toca descargarse a un vídeo que NO es el que se está viendo, se baja entero a
  // memoria en vez de verlo «en directo» (así se descarga una sola vez y se queda ahí hasta cerrar la pestaña).
  // El vídeo que se está viendo siempre se ve en directo (empieza antes); si le toca antes de terminar de
  // bajarse, se cancela la descarga a memoria y se ve en directo, como siempre.
  useEffect(() => {
    videos.forEach((v) => {
      if (!keepInMemory(v) || memState[v.id]) return
      const url = urlOf(v)
      if (cachedVideo(url)) {
        setMemState((m) => ({ ...m, [v.id]: 'saved' }))
        return
      }
      if (v.id === current?.id || !started.current[v.id]) return
      // Un vídeo que ya se estaba viendo en directo solo se guarda en memoria cuando ya se ha descargado entero
      // (así el navegador casi siempre lo tiene en su caché y no hay que bajarlo otra vez).
      if (ready[v.id] && !full[v.id]) return
      const ctrl = new AbortController()
      memAbort.current[v.id] = ctrl
      const timeout = setTimeout(() => ctrl.abort(), 60000) // si tarda más de un minuto, se ve en directo
      setMemState((m) => ({ ...m, [v.id]: 'pending' }))
      void fetchVideoToMemory(url, ctrl.signal).then((saved) => {
        clearTimeout(timeout)
        delete memAbort.current[v.id]
        setMemState((m) => ({ ...m, [v.id]: saved ? 'saved' : 'network' }))
      })
    })
    // Si el que le toca ahora estaba bajándose a memoria, se cancela y se ve en directo.
    const cur = current?.id
    if (cur && memState[cur] === 'pending') memAbort.current[cur]?.abort()
  })

  // Solo el vídeo actual se reproduce; los demás se quedan en pausa, ya cargados y listos.
  // Al salir de un vídeo NO se rebobina: saltar al segundo 0 obligaba al navegador a volver a pedir el principio
  // (que ya había descartado) y por eso reaparecía la carga al volver. Rebobinar se hace al volver a ese vídeo,
  // y solo si el principio sigue en memoria; si no, continúa por donde iba.
  const lastShown = useRef<string | undefined>(undefined)
  useEffect(() => {
    const changed = lastShown.current !== current?.id
    lastShown.current = current?.id
    videos.forEach((v) => {
      const el = videoRefs.current[v.id]
      if (!el) return
      if (v.id === current?.id) {
        el.muted = true
        if (changed && el.currentTime > 0.1) {
          try {
            const b = el.buffered
            for (let i = 0; i < b.length; i++) {
              if (b.start(i) <= 0.05 && b.end(i) > 1) {
                el.currentTime = 0
                break
              }
            }
          } catch {}
        }
        if (paused) el.pause()
        else tryPlay(el)
      } else {
        el.pause()
      }
    })
  }, [videos, current?.id, isMobile, paused, tryPlay])

  // Cada vídeo se ve ENTERO, con la duración que tenga (la que le hayas dejado al editarlo): el carrusel pasa al
  // siguiente cuando el vídeo actual termina. Ya no hay límite de 6 segundos. Si solo hay un vídeo, se repite en bucle.
  // En ordenador no pasa a la siguiente toma hasta que esa esté lista (como mucho espera 20 s extra): así, al cambiar,
  // salta directamente sin enseñar el círculo de carga. En MÓVIL pasa en el momento: allí el siguiente puede tardar
  // mucho en bajarse (o el navegador no avisar de que está listo) y el vídeo se quedaba congelado en el final.
  // Las flechas y los puntos siguen funcionando al momento.
  const readyNow = useRef({ ready, full })
  readyNow.current = { ready, full }
  const currentIdRef = useRef<string | undefined>(undefined)
  currentIdRef.current = current?.id
  const upcomingRef = useRef<VideoItem | undefined>(undefined)
  upcomingRef.current = slideCount > 0 ? videos[(safeIndex + 1) % slideCount] : undefined
  const pausedRef = useRef(false)
  pausedRef.current = paused
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const advanceWhenReady = (fromId: string) => {
    if (advanceTimer.current) clearTimeout(advanceTimer.current)
    let extra = 0
    const tick = () => {
      if (currentIdRef.current !== fromId) return // el visitante ya ha cambiado de toma con las flechas o los puntos
      if (pausedRef.current) {
        advanceTimer.current = setTimeout(tick, 500) // en pausa: se queda quieto hasta que se reanude
        return
      }
      const upcoming = upcomingRef.current
      const upcomingReady = !!upcoming && (readyNow.current.ready[upcoming.id] || readyNow.current.full[upcoming.id])
      if (!lightNow && !upcomingReady && extra < 20000) {
        extra += 500
        advanceTimer.current = setTimeout(tick, 500)
        return
      }
      next()
    }
    tick()
  }
  useEffect(
    () => () => {
      if (advanceTimer.current) clearTimeout(advanceTimer.current)
    },
    [],
  )

  // Primer toque del visitante: si el vídeo actual aún no ha arrancado (el navegador esperaba un gesto), se arranca.
  // En iPhone, solo los toques «completos» (al levantar el dedo) cuentan como gesto; por eso se escucha touchend y click.
  const anyPlayed = Object.keys(played).length > 0
  useEffect(() => {
    if (anyPlayed) return
    const retry = () => {
      const id = currentIdRef.current
      const el = id ? videoRefs.current[id] : null
      if (el && el.paused && !pausedRef.current) tryPlay(el)
    }
    const events = ['touchend', 'pointerup', 'click', 'keydown']
    events.forEach((e) => window.addEventListener(e, retry, { passive: true }))
    return () => events.forEach((e) => window.removeEventListener(e, retry))
  }, [anyPlayed, tryPlay])

  // Red de seguridad: el círculo de carga NUNCA se queda girando para siempre.
  //  · a los 6 s, si el vídeo ni siquiera ha empezado (sigue en pausa): el navegador está esperando un toque
  //    → se enseña la imagen del vídeo con el botón de play;
  //  · a los 15 s, si ha empezado pero sigue sin tener datos suficientes: se prueba con el archivo original.
  const curId = current?.id
  const curStarted = !!curId && !!played[curId]
  useEffect(() => {
    if (!curId || paused || curStarted) return
    const t1 = setTimeout(() => {
      const el = videoRefs.current[curId]
      if (el && el.paused && el.readyState < 3) setAutoplayBlocked(true)
    }, 6000)
    const t2 = setTimeout(() => {
      const el = videoRefs.current[curId]
      if (el && !blockedRef.current && el.readyState < 3) setOriginal((o) => (o[curId] ? o : { ...o, [curId]: true }))
    }, 15000)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [curId, paused, curStarted, autoplayBlocked])

  const toggleMute = () => {
    const audio = audioRef.current
    if (!audio) return
    if (muted) {
      audio.muted = false
      audio.volume = 0.5
      void audio.play().catch(() => {})
      setMuted(false)
    } else {
      audio.muted = true
      setMuted(true)
    }
  }

  // Cada vídeo de fondo, reutilizado tanto en la caja móvil como en el fondo de escritorio.
  // Si todavía no has subido ningún vídeo con categoría "hero", se muestra un fondo
  // neutro con el logo en vez de fotos de stock.
  const renderSlides = (mobile: boolean) => {
    if (videos.length === 0) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0b0e14] to-[#1a1f2b]">
          <span className="text-2xl font-extrabold tracking-wide text-white/60 sm:text-3xl">
            Drone<span className="text-[var(--gold)]">sur</span>
          </span>
        </div>
      )
    }
    // Solo se pinta la versión (móvil o escritorio) que corresponde a esta pantalla.
    if (isMobile === null || mobile !== isMobile) return null
    // Vídeo ligero (1280 px) en móviles (en cualquier orientación) y en ventanas estrechas.
    const lightVideo = mobile || phoneDevice

    return (
      <>
        {videos.map((v, i) => {
          const isCurrent = i === safeIndex
          return (
            <div
              key={v.id}
              className={`absolute inset-0 transition-opacity duration-1000 ${
                isCurrent ? 'opacity-100' : 'opacity-0'
              }`}
              aria-hidden={!isCurrent}
            >
              <video
                ref={(el) => {
                  videoRefs.current[v.id] = el
                  if (el) el.muted = true
                }}
                className={`h-full w-full ${mobile ? 'object-contain' : 'object-cover'}`}
                // Sin "src" = todavía no le toca descargarse. Al tocarle, se pone el enlace.
                // En móvil se pide una copia reducida a 1280 px de ancho (se ve igual de nítida en
                // la pantalla y pesa mucho menos). En escritorio, el vídeo igual que siempre.
                src={(() => {
                  if (!canLoad(i)) return undefined
                  const url = original[v.id]
                    ? v.url
                    : playableVideoUrl(v.url, lightVideo && !fullQuality[v.id] ? MOBILE_VIDEO_WIDTH : undefined)
                  if (original[v.id] || !(lightVideo && !fullQuality[v.id])) return url
                  // Móvil: si ya está en memoria se usa esa copia; si no, el vídeo actual se ve en directo y los demás
                  // esperan a que termine su descarga a memoria (o a que se sepa que no se puede guardar).
                  const inMemory = cachedVideo(url)
                  if (inMemory) return inMemory
                  // (Si ya se estaba viendo en directo, conserva su enlace mientras se guarda en memoria.)
                  return isCurrent || memState[v.id] === 'network' || ready[v.id] || full[v.id] ? url : undefined
                })()}
                poster={v.poster ?? (isCurrent ? videoPosterUrl(v.url, mobile ? MOBILE_VIDEO_WIDTH : 1920) : undefined)}
                muted
                loop={slideCount < 2}
                playsInline
                preload="auto"
                onLoadedMetadata={(e) => {
                  const { videoWidth: w, videoHeight: h } = e.currentTarget
                  if (w && h) setRatios((r) => (r[v.id] === w / h ? r : { ...r, [v.id]: w / h }))
                }}
                onCanPlay={(e) => {
                  setReady((r) => (r[v.id] ? r : { ...r, [v.id]: true }))
                  if (stalledId === v.id) setStalledId(null)
                  if (isCurrent && !paused) tryPlay(e.currentTarget)
                }}
                onCanPlayThrough={() => setFull((f) => (f[v.id] ? f : { ...f, [v.id]: true }))}
                onEnded={() => {
                  if (isCurrent && slideCount > 1) advanceWhenReady(v.id)
                }}
                onPlaying={() => {
                  setAutoplayBlocked(false)
                  if (stalledId === v.id) setStalledId(null)
                  setPlayed((p) => (p[v.id] ? p : { ...p, [v.id]: true }))
                }}
                onWaiting={(e) => {
                  // Al repetirse un vídeo en bucle el navegador avisa de una espera mínima: no es una carga a medias.
                  const el = e.currentTarget
                  if (el.currentTime < 0.3 || (el.duration && el.duration - el.currentTime < 0.3)) return
                  if (isCurrent) setStalledId(v.id)
                }}
                onError={(e) => {
                  // Si un vídeo falla, se da por terminado para que siga la cola y,
                  // si era el que se estaba viendo, se salta al siguiente.
                  if (!e.currentTarget.getAttribute('src')) return
                  // Si falla la copia guardada en memoria, se olvida y se vuelve a ver directamente de internet.
                  if (memState[v.id] === 'saved') {
                    forgetVideo(urlOf(v))
                    setMemState((m) => ({ ...m, [v.id]: 'network' }))
                    return
                  }
                  // Si falló la copia reducida del móvil, antes de darlo por perdido se prueba
                  // con el vídeo de siempre.
                  if (lightVideo && !fullQuality[v.id] && playableVideoUrl(v.url, MOBILE_VIDEO_WIDTH) !== playableVideoUrl(v.url)) {
                    setFullQuality((f) => ({ ...f, [v.id]: true }))
                    return
                  }
                  // Último recurso: el archivo original, sin conversión (por si Cloudinary no puede prepararlo).
                  if (!original[v.id] && v.url !== urlOf(v)) {
                    setOriginal((o) => ({ ...o, [v.id]: true }))
                    return
                  }
                  setReady((r) => ({ ...r, [v.id]: true }))
                  setFull((f) => ({ ...f, [v.id]: true }))
                  if (isCurrent && slideCount > 1) next()
                }}
              />
            </div>
          )
        })}
        {autoplayBlocked && !paused && (
          <button
            type="button"
            onClick={() => {
              const el = current ? videoRefs.current[current.id] : null
              if (el) tryPlay(el)
            }}
            aria-label={lang === 'en' ? 'Play video' : 'Reproducir vídeo'}
            className="absolute inset-0 z-[15] flex items-center justify-center"
          >
            <span className="rounded-full border border-white/40 bg-black/50 p-4 text-white shadow-lg backdrop-blur-sm sm:p-5">
              <Play className="h-7 w-7 sm:h-9 sm:w-9" />
            </span>
          </button>
        )}
        {loading && (
          <div
            className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
            role="status"
            aria-label="Cargando vídeo"
          >
            <div className="h-12 w-12 animate-spin rounded-full border-4 border-white/25 border-t-[var(--gold)] sm:h-14 sm:w-14" />
          </div>
        )}
      </>
    )
  }

  // Los puntos del carrusel (barra de progreso), reutilizados en las dos versiones.
  const dots = (compact: boolean) =>
    Array.from({ length: slideCount }).map((_, i) => (
      <button
        key={i}
        onClick={() => setIndex(i)}
        aria-label={`Slide ${i + 1}`}
        className={`rounded-full transition-all ${compact ? 'h-1' : 'h-1.5'} ${
          i === index
            ? `${compact ? 'w-5' : 'w-8'} bg-[var(--gold)]`
            : `${compact ? 'w-1.5' : 'w-2.5'} bg-white/50`
        }`}
      />
    ))

  // Flechas, puntos y botón de silenciar, reutilizados en las dos versiones (tamaño distinto en cada una).
  const controls = (compact: boolean) => (
    <>
      <button
        onClick={prev}
        className={`absolute left-3 top-1/2 z-20 -translate-y-1/2 rounded-full border border-white/30 bg-black/40 text-white backdrop-blur-sm transition hover:bg-black/70 ${
          compact ? 'p-1.5' : 'p-2.5 sm:left-6'
        }`}
        aria-label={t('hero.prev')}
      >
        <ChevronLeft className={compact ? 'h-4 w-4' : 'h-5 w-5'} />
      </button>
      <button
        onClick={next}
        className={`absolute right-3 top-1/2 z-20 -translate-y-1/2 rounded-full border border-white/30 bg-black/40 text-white backdrop-blur-sm transition hover:bg-black/70 ${
          compact ? 'p-1.5' : 'p-2.5 sm:right-6'
        }`}
        aria-label={t('hero.next')}
      >
        <ChevronRight className={compact ? 'h-4 w-4' : 'h-5 w-5'} />
      </button>
      {compact ? (
        <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 gap-2">{dots(true)}</div>
      ) : (
        // Escritorio: fila inferior con «Ver servicios» a la izquierda de los puntos y «Ver (categoría)» a la derecha.
        // Los puntos quedan siempre en el centro; los botones, pegados a ellos.
        <div className="pointer-events-none absolute inset-x-0 bottom-7 z-20 grid grid-cols-[1fr_auto_1fr] items-center gap-5 px-28">
          <div className="pointer-events-auto flex min-w-0 justify-end">
            <a
              href="#servicios"
              className="animate-fade-up rounded-full border border-white/50 bg-black/40 px-3.5 py-1.5 text-xs font-semibold text-white shadow-lg backdrop-blur-sm transition hover:bg-black/60"
            >
              {t('hero.services')}
            </a>
          </div>
          <div className="pointer-events-auto flex gap-2">{dots(false)}</div>
          <div className="pointer-events-auto flex min-w-0 justify-start">{catButton('px-3.5 py-1.5 text-xs')}</div>
        </div>
      )}
    </>
  )

  const boxRatio = (current && ratios[current.id]) || 16 / 9

  return (
    <section
      id="top"
      onPointerDown={revealOnTouch}
      className="group relative mt-16 w-full overflow-hidden bg-background sm:bg-black sm:h-[calc(100svh-4rem)] sm:min-h-[32rem]"
    >
      {/* ---------- MÓVIL: caja con la forma de cada vídeo, sin recortar ni franjas ---------- */}
      <div
        className="relative mx-auto transition-[width,aspect-ratio] duration-500 sm:hidden"
        // La caja toma la forma del vídeo que se ve. Si es muy alto, se estrecha para no pasar del 80 % de la pantalla.
        style={{ aspectRatio: boxRatio, width: `min(100%, ${80 * boxRatio}svh)` }}
      >
        {renderSlides(true)}
        <div className="pointer-events-none absolute inset-0 bg-black/10" />
        {controls(true)}
        {catLink && <div className="absolute bottom-7 left-3 z-20 max-w-[70%]">{catButton('px-3 py-1.5 text-xs')}</div>}
        {hasMusic && (
          <button
            onClick={toggleMute}
            className="absolute bottom-3 right-3 z-20 rounded-full border border-white/30 bg-black/40 p-2 text-white backdrop-blur-sm transition hover:bg-black/70"
            aria-label={muted ? t('hero.mute') : t('hero.unmute')}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        )}
      </div>

      {/* ---------- MÓVIL: contenido debajo del vídeo, ya no encima ---------- */}
      <div className="flex flex-col items-center gap-5 bg-[#0b0e14] px-4 py-8 text-center sm:hidden">
        <h1 className="text-balance text-3xl font-extrabold leading-tight text-white">
          {heroTitle}
        </h1>
        <p className="max-w-md text-pretty text-sm text-white/80">{t('hero.subtitle')}</p>
        <a
          href="#servicios"
          className="rounded-full border border-white/40 bg-white/10 px-6 py-2.5 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
        >
          {t('hero.services')}
        </a>
      </div>

      {/* ---------- ESCRITORIO: igual que siempre, vídeo a pantalla completa con el texto encima ---------- */}
      <div className="absolute inset-0 hidden sm:block">
        {renderSlides(false)}
        {/* Sin oscurecer el vídeo ni la parte de arriba. Solo una sombra muy tenue en la parte baja, para que el texto
            blanco se lea bien. Ya no hay degradado hacia el color de fondo de la web (en modo claro se veía blanco y forzado). */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(to top, rgba(0,0,0,0.32) 0%, rgba(0,0,0,0.14) 24%, rgba(0,0,0,0) 48%)',
          }}
        />

        <div className="relative z-10 mx-auto flex h-full max-w-5xl flex-col items-center justify-end px-4 pb-24 text-center">
          <h1 className="animate-fade-up text-balance text-3xl font-extrabold leading-tight text-white drop-shadow-lg sm:text-4xl md:text-[2.6rem] lg:text-[3.25rem]">
            {heroTitle}
          </h1>
          <p className="animate-fade-up mt-3 max-w-2xl text-pretty text-[0.95rem] text-white/85 drop-shadow md:text-base">
            {t('hero.subtitle')}
          </p>
        </div>

        {controls(false)}

        {hasMusic && (
          <button
            onClick={toggleMute}
            className="absolute bottom-6 right-6 z-20 rounded-full border border-white/30 bg-black/40 p-3 text-white backdrop-blur-sm transition hover:bg-black/70"
            aria-label={muted ? t('hero.mute') : t('hero.unmute')}
          >
            {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>
        )}

        <a
          href={`#${scrollTo}`}
          className="absolute bottom-6 left-6 z-20 hidden flex-col items-center gap-1 text-white/80 transition hover:text-white sm:flex"
          aria-label={t('hero.scroll')}
        >
          <span className="text-[10px] font-semibold uppercase tracking-widest">
            {t('hero.scroll')}
          </span>
          <ChevronDown className="animate-scroll-bob h-5 w-5" />
        </a>
      </div>

      {/* Pausa del carrusel y los vídeos: invisible hasta que pasas el ratón por encima (o tocas en el móvil).
          Con el teclado también se puede alcanzar con Tab. */}
      {slideCount > 0 && (
        <button
          type="button"
          onClick={() => setUserPaused(!paused)}
          aria-pressed={paused}
          aria-label={
            lang === 'en'
              ? paused
                ? 'Resume carousel and videos'
                : 'Pause carousel and videos'
              : paused
                ? 'Reanudar carrusel y vídeos'
                : 'Pausar carrusel y vídeos'
          }
          className={`absolute right-3 top-3 z-30 rounded-full border border-white/30 bg-black/50 p-1.5 text-white backdrop-blur-sm transition hover:bg-black/80 focus-visible:opacity-100 group-hover:opacity-100 sm:right-4 sm:top-4 sm:p-2 ${
            touchReveal ? 'opacity-100' : 'opacity-0 [@media(hover:none)]:pointer-events-none'
          }`}
        >
          {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
        </button>
      )}

      {/* Música de fondo cinematográfica (común a móvil y escritorio) */}
      {hasMusic && (
        <audio
          ref={audioRef}
          src={music}
          loop
          muted
          preload="none"
          onError={() => setMusicBroken(true)}
        />
      )}

      {/* Aviso: "optimizado para ordenador" — solo en móvil, se puede cerrar */}
      {showDesktopNotice && (
        <div className="fixed inset-x-4 bottom-4 z-[200] flex items-center gap-3 rounded-xl border border-white/10 bg-[#12151c]/95 px-4 py-3 text-white shadow-xl backdrop-blur-sm sm:hidden">
          <p className="flex-1 text-xs leading-snug text-white/85">
            {lang === 'en'
              ? 'This site is best viewed on a computer. On mobile, some parts may look different.'
              : 'Este sitio está optimizado para verse en ordenador. En móvil algunas partes pueden verse distintas.'}
          </p>
          <button
            onClick={() => setShowDesktopNotice(false)}
            className="shrink-0 rounded-full border border-white/20 px-3 py-1 text-xs font-medium text-white/90 transition hover:bg-white/10"
            aria-label={lang === 'en' ? 'Close notice' : 'Cerrar aviso'}
          >
            {lang === 'en' ? 'Got it' : 'Entendido'}
          </button>
        </div>
      )}
    </section>
  )
}
