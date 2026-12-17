'use client'

import { createElement, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useA11y } from '@/components/accessibility-provider'

// Aparición de bloques al hacer scroll (fundido suave hacia arriba), sin librerías.
//
//  · Los bloques que ya se ven al cargar la página NO se animan (se ven al instante).
//  · Los que están más abajo empiezan ocultos y aparecen cuando el visitante llega a ellos:
//    así no se pinta ni se anima nada que todavía no se ve.
//  · La animación se REPITE: cuando un bloque sale del todo de la pantalla vuelve a quedar oculto,
//    y al volver a entrar (bajando o subiendo) aparece otra vez.
//  · Con «reducir movimiento» (sistema o panel de accesibilidad) todo se ve directamente, sin animar.
//  · Sin JavaScript (o si algo falla) el contenido se ve igual: lo oculto solo se pone ya en el navegador.

export type RevealPhase = 'idle' | 'hidden' | 'shown'

// Un IntersectionObserver compartido para todos los bloques de la página (antes había uno por bloque), y sin
// leer medidas del layout: el propio observador dice, en su primera respuesta, si el bloque ya estaba a la vista.
//  · `enterObserver` avisa cuando el bloque entra (con un margen del 8 % abajo, para que no aparezca pegado al borde).
//  · `leaveObserver` avisa cuando el bloque sale POR COMPLETO de la pantalla: solo entonces se vuelve a ocultar,
//    así nunca se ve cómo desaparece un bloque que todavía se está viendo.
let enterObserver: IntersectionObserver | null = null
let leaveObserver: IntersectionObserver | null = null
const enterListeners = new WeakMap<Element, (entry: IntersectionObserverEntry) => void>()
const leaveListeners = new WeakMap<Element, (entry: IntersectionObserverEntry) => void>()

function watch(
  el: Element,
  onEnter: (entry: IntersectionObserverEntry) => void,
  onLeave: (entry: IntersectionObserverEntry) => void,
): () => void {
  if (!enterObserver) {
    enterObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) enterListeners.get(entry.target)?.(entry)
      },
      { rootMargin: '0px 0px -8% 0px' },
    )
  }
  if (!leaveObserver) {
    leaveObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) leaveListeners.get(entry.target)?.(entry)
    })
  }
  enterListeners.set(el, onEnter)
  leaveListeners.set(el, onLeave)
  enterObserver.observe(el)
  leaveObserver.observe(el)
  return () => {
    enterListeners.delete(el)
    leaveListeners.delete(el)
    enterObserver?.unobserve(el)
    leaveObserver?.unobserve(el)
  }
}

// idle = se ve tal cual · hidden = esperando a entrar en pantalla · shown = ha entrado (se anima una vez)
export function useReveal<T extends HTMLElement = HTMLElement>() {
  const ref = useRef<T>(null)
  const { reduceMotion } = useA11y()
  const [phase, setPhase] = useState<RevealPhase>('idle')

  useEffect(() => {
    const el = ref.current
    if (!el || reduceMotion || typeof IntersectionObserver === 'undefined') {
      setPhase('idle')
      return
    }
    let first = true
    let seen = false // ¿ha estado ya a la vista alguna vez? (para no ocultar lo que empieza fuera de pantalla)
    const stop = watch(
      el,
      (entry) => {
        const wasFirst = first
        first = false
        if (entry.isIntersecting) {
          seen = true
          // Si ya estaba a la vista al cargar: se deja verlo sin animar.
          // Si estaba oculto (por abajo, o porque salió antes de pantalla): ahora sí entra, con la animación.
          // Si ya se está viendo (idle / shown), no se toca: así no se repite la animación sobre algo visible.
          setPhase((p) => (wasFirst ? 'idle' : p === 'hidden' ? 'shown' : p))
        } else if (wasFirst) {
          // Por encima de la pantalla (página recargada a mitad) = visible; por debajo = oculto hasta llegar.
          setPhase(entry.boundingClientRect.top < 0 ? 'idle' : 'hidden')
        }
      },
      (entry) => {
        // Ha salido del todo de la pantalla: se vuelve a ocultar para que aparezca otra vez al volver a verlo.
        if (entry.isIntersecting) {
          seen = true
        } else if (seen) {
          setPhase('hidden')
        }
      },
    )
    return stop
  }, [reduceMotion])

  return { ref, phase }
}

// Clase CSS que corresponde a cada fase (ver app/globals.css).
export function phaseClass(phase: RevealPhase): string {
  return phase === 'hidden' ? 'rv-hidden' : phase === 'shown' ? 'rv-shown' : ''
}

// Retraso de entrada (para que las tarjetas salgan una detrás de otra).
export function delayStyle(ms: number): CSSProperties | undefined {
  return ms > 0 ? ({ '--rv-delay': `${ms}ms` } as CSSProperties) : undefined
}

type RevealTag = 'div' | 'section' | 'article' | 'li' | 'ul' | 'p' | 'span'

export function Reveal({
  as = 'div',
  delay = 0,
  className = '',
  id,
  children,
}: {
  as?: RevealTag
  delay?: number // milisegundos
  className?: string
  id?: string
  children?: ReactNode
}) {
  const { ref, phase } = useReveal<HTMLElement>()
  return createElement(
    as,
    { ref, id, className: `${className} ${phaseClass(phase)}`.trim(), style: delayStyle(delay) },
    children,
  )
}

// ¿Se ve ahora mismo en pantalla? (a diferencia de useReveal, se actualiza al entrar Y al salir.)
// Sirve para detener animaciones infinitas cuando no se ven.
export function useInView<T extends HTMLElement = HTMLElement>(threshold = 0.1) {
  const ref = useRef<T>(null)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold })
    observer.observe(el)
    return () => observer.disconnect()
  }, [threshold])
  return { ref, inView }
}

// Número que sube desde 0 hasta `value` cuando aparece en pantalla.
// El número se escribe directamente en el texto (sin que React repinte el componente en cada fotograma).
export function CountUp({ value, duration = 1400 }: { value: number; duration?: number }) {
  const { ref, phase } = useReveal<HTMLSpanElement>()

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (phase === 'idle') {
      el.textContent = String(value)
      return
    }
    if (phase === 'hidden') {
      el.textContent = '0'
      return
    }
    let frame = 0
    const start = performance.now()
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration)
      el.textContent = String(Math.round(value * (1 - Math.pow(1 - p, 3)))) // frena suavemente al final
      if (p < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [phase, value, duration, ref])

  // key = value: si la cifra cambia, se crea de nuevo y React no pelea con el texto que escribimos a mano.
  return (
    <span key={value} ref={ref} className="tabular-nums" suppressHydrationWarning>
      {value}
    </span>
  )
}

// Para cifras escritas como texto («6», «4K», «48h»): anima el número y deja el resto tal cual.
export function CountUpText({ value }: { value: string }) {
  const m = /^(\d+)(.*)$/.exec(value.trim())
  if (!m) return <>{value}</>
  return (
    <>
      <CountUp value={Number(m[1])} />
      {m[2]}
    </>
  )
}
