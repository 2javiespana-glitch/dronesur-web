'use client'

import { createElement, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useA11y } from '@/components/accessibility-provider'

// Aparición de bloques al hacer scroll (fundido suave hacia arriba), sin librerías.
//
//  · Los bloques que ya se ven al cargar la página NO se animan (se ven al instante).
//  · Los que están más abajo empiezan ocultos y aparecen cuando el visitante llega a ellos:
//    así no se pinta ni se anima nada que todavía no se ve.
//  · Con «reducir movimiento» (sistema o panel de accesibilidad) todo se ve directamente, sin animar.
//  · Sin JavaScript (o si algo falla) el contenido se ve igual: lo oculto solo se pone ya en el navegador.

export type RevealPhase = 'idle' | 'hidden' | 'shown'

// UN solo IntersectionObserver para todos los bloques de la página (antes había uno por bloque), y sin
// leer medidas del layout: el propio observador dice, en su primera respuesta, si el bloque ya estaba a la vista.
let sharedObserver: IntersectionObserver | null = null
const listeners = new WeakMap<Element, (entry: IntersectionObserverEntry) => void>()

function watch(el: Element, onEntry: (entry: IntersectionObserverEntry) => void): () => void {
  if (!sharedObserver) {
    sharedObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) listeners.get(entry.target)?.(entry)
      },
      { rootMargin: '0px 0px -8% 0px' },
    )
  }
  listeners.set(el, onEntry)
  sharedObserver.observe(el)
  return () => {
    listeners.delete(el)
    sharedObserver?.unobserve(el)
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
    const stop = watch(el, (entry) => {
      const wasFirst = first
      first = false
      if (entry.isIntersecting) {
        // Si ya estaba a la vista al cargar: se deja verlo sin animar. Si no, ahora sí entra.
        setPhase(wasFirst ? 'idle' : 'shown')
        stop()
      } else if (wasFirst) {
        // Por encima de la pantalla (página recargada a mitad) = visible; por debajo = oculto hasta llegar.
        if (entry.boundingClientRect.top < 0) {
          setPhase('idle')
          stop()
        } else setPhase('hidden')
      }
    })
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
