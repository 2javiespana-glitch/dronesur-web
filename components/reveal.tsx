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
    // Ya está en pantalla (o por encima, si se recargó a mitad de página): se deja verlo sin animación.
    if (el.getBoundingClientRect().top < window.innerHeight * 0.9) {
      setPhase('idle')
      return
    }
    setPhase('hidden')
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setPhase('shown')
          observer.disconnect()
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -6% 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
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
export function CountUp({ value, duration = 1400 }: { value: number; duration?: number }) {
  const { ref, phase } = useReveal<HTMLSpanElement>()
  const [n, setN] = useState(value)

  useEffect(() => {
    if (phase === 'idle') {
      setN(value)
      return
    }
    if (phase === 'hidden') {
      setN(0)
      return
    }
    let frame = 0
    const start = performance.now()
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration)
      setN(Math.round(value * (1 - Math.pow(1 - p, 3)))) // frena suavemente al final
      if (p < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [phase, value, duration])

  return (
    <span ref={ref} className="tabular-nums">
      {n}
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
