'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useSite } from '@/components/site-provider'
import { SITE } from '@/lib/content'
import { MAP_PROVINCES } from '@/lib/coverage-map-data'

// Orden en el que saltan las provincias (de oeste a este).
const ORDER = ['Cádiz', 'Málaga', 'Jaén', 'Granada', 'Almería', 'Murcia']
const STEP = 450 // milisegundos entre un salto y el siguiente

const covered = (name: string) => (SITE.coverage as readonly string[]).includes(name)

const CSS = `
.cmap svg{display:block;width:100%;height:auto;overflow:visible}
.cmap path{stroke-linejoin:round}
.cmap .lift,.cmap .side,.cmap .shadow{transition:transform .7s cubic-bezier(.3,2,.45,1) var(--d),opacity .5s var(--d)}
.cmap .face,.cmap .side{transition:fill .4s var(--d),transform .7s cubic-bezier(.3,2,.45,1) var(--d)}
.cmap .face{stroke:#c9a227;stroke-width:1.8}
.cmap .mesh{fill:none;stroke:#fff;stroke-width:.9;opacity:.6;pointer-events:none}
.cmap .off .face{fill:#fff}
.cmap .off .mesh{stroke:#c9a227;opacity:.4}
.cmap .green{--idle:#a8cdab;--up:#159447;--hot:#1fcb5c;--side:#0a5c2b}
.cmap .yellow{--idle:#f3e3a1;--up:#f2bd00;--hot:#ffd91a;--side:#a57b00}
.cmap .on .face{fill:var(--idle)}
.cmap .on .side{fill:var(--side)}
.cmap .shadow{fill:#000;opacity:0;filter:blur(7px)}
.cmap .up .face{fill:var(--up)}
.cmap .up .lift{transform:translateY(-34px)}
.cmap .up .s1{transform:translateY(5px)}
.cmap .up .s2{transform:translateY(10px)}
.cmap .up .s3{transform:translateY(15px)}
.cmap .up .shadow{opacity:.28;transform:translateY(4px)}
.cmap .hot .face{fill:var(--hot)}
.cmap .hot .lift{transform:translateY(-50px)}
.cmap .hot .shadow{opacity:.35}
.cmap text{font-size:19px;font-weight:700;text-anchor:middle;pointer-events:none;fill:#6b6b6b}
.cmap .green text{fill:#fff;paint-order:stroke;stroke:#0a5c2b;stroke-width:3px}
.cmap .yellow text{fill:#1a1a1a;paint-order:stroke;stroke:#fff;stroke-width:3px}
.cmap .hit{fill:transparent;cursor:pointer;outline:none}
.cmap .hit:focus-visible{stroke:#1a1a1a;stroke-width:3}
@media (prefers-reduced-motion:reduce){.cmap *{transition-duration:0s!important;transition-delay:0s!important}}
`

export function CoverageMap() {
  const { lang } = useSite()
  const ref = useRef<HTMLDivElement>(null)
  const [up, setUp] = useState(false)
  const [done, setDone] = useState(false) // al acabar la secuencia, el ratón responde sin retraso
  const [hot, setHot] = useState<string | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    let timer: number | undefined
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        io.disconnect()
        setUp(true)
        timer = window.setTimeout(() => setDone(true), ORDER.length * STEP + 700)
      },
      { threshold: 0.6 },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      window.clearTimeout(timer)
    }
  }, [])

  return (
    <div ref={ref} className="cmap rounded-2xl border border-border bg-card p-4 sm:p-8">
      <style>{CSS}</style>
      <svg
        viewBox="0 0 1000 630"
        role="group"
        aria-label={lang === 'en' ? 'Map of covered provinces' : 'Mapa de provincias cubiertas'}
      >
        {MAP_PROVINCES.map((p) => {
          const on = covered(p.name)
          const color = p.name === 'Murcia' ? 'yellow' : 'green'
          const delay = done ? 0 : Math.max(ORDER.indexOf(p.name), 0) * STEP
          return (
            <g
              key={p.name}
              className={on ? `on ${color} ${up ? 'up' : ''} ${hot === p.name ? 'hot' : ''}` : 'off'}
              style={{ '--d': `${delay}ms` } as CSSProperties}
            >
              {on && <path className="shadow" d={p.d} />}
              <g className="lift">
                {on && ['s3', 's2', 's1'].map((s) => <path key={s} className={`side ${s}`} d={p.d} />)}
                <path className="face" d={p.d} />
                <path className="mesh" d={p.mesh} />
                <text x={p.x} y={p.y + 6}>{p.name}</text>
              </g>
            </g>
          )
        })}
        {/* Zonas sensibles fijas: no se mueven, así el salto no hace parpadear el cursor. */}
        {MAP_PROVINCES.filter((p) => covered(p.name)).map((p) => (
          <path
            key={p.name}
            className="hit"
            d={p.d}
            transform={up ? 'translate(0 -34)' : undefined}
            tabIndex={0}
            aria-label={`${p.name}: ${lang === 'en' ? 'covered' : 'cubierta'}`}
            onPointerEnter={() => setHot(p.name)}
            onPointerLeave={() => setHot(null)}
            onFocus={() => setHot(p.name)}
            onBlur={() => setHot(null)}
          />
        ))}
      </svg>
    </div>
  )
}
