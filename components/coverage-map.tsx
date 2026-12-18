'use client'

import type { CSSProperties } from 'react'
import { useReveal } from '@/components/reveal'
import { useSite } from '@/components/site-provider'
import { SITE } from '@/lib/content'
import { MAP_H, MAP_PROVINCES, MAP_W } from '@/lib/coverage-map-data'
import './coverage-map.css'

// Orden en el que saltan las provincias cubiertas, como una ola: Cádiz, Málaga, Granada, Jaén, Almería y Murcia.
const WAVE = ['cadiz', 'malaga', 'granada', 'jaen', 'almeria', 'murcia']

// «Almería» → «almeria»: así da igual cómo estén escritas en el admin (tildes, mayúsculas).
const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()

// Mapa pequeño de Andalucía (verde) y Murcia (amarillo). Las provincias cubiertas (SITE.coverage) tienen color;
// las demás quedan en blanco. Al pasar el cursor se levantan y se colorean más vivas; al llegar al mapa
// al hacer scroll saltan una a una (y vuelven a saltar cada vez que se vuelve a ver).
export function CoverageMap() {
  const { lang } = useSite()
  const { ref, phase } = useReveal<HTMLDivElement>()

  const coveredIds = new Set((SITE.coverage as readonly string[]).map(norm))
  const covered = MAP_PROVINCES.filter((p) => coveredIds.has(p.id))
  // Turno en la ola: primero los de WAVE (en ese orden); si el admin añade otra provincia, va detrás.
  const turn = (id: string) => {
    const i = WAVE.indexOf(id)
    return i >= 0 ? i : WAVE.length + covered.findIndex((p) => p.id === id)
  }

  const label =
    (lang === 'en' ? 'Coverage map: ' : 'Mapa de cobertura: ') + covered.map((p) => p.name).join(', ')

  return (
    <div ref={ref} className={`cmap ${phase === 'shown' ? 'go' : ''}`}>
      <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} role="img" aria-label={label}>
        <defs>
          {MAP_PROVINCES.map((p) => (
            <path key={p.id} id={`cmap-p-${p.id}`} d={p.d} />
          ))}
          <filter id="cmap-blur" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
        </defs>

        {/* De norte a sur: la que se levanta tapa a la de arriba, nunca al revés. */}
        {MAP_PROVINCES.map((p) => {
          const on = coveredIds.has(p.id)
          const color = p.group === 'murcia' ? 'yellow' : 'green'
          const href = `#cmap-p-${p.id}`
          return (
            <g
              key={p.id}
              className={`${on ? `cov ${color}` : 'off'}`}
              style={on ? ({ '--i': turn(p.id) } as CSSProperties) : undefined}
            >
              {on && (
                <>
                  <use href={href} className="shadow" filter="url(#cmap-blur)" transform="translate(0 6)" />
                  <use href={href} className="side" />
                  <use href={href} className="side-mid" />
                </>
              )}
              <g className="lift">
                <use href={href} className="face" />
                <path d={p.mesh} className="mesh" />
                <text x={p.label[0]} y={p.label[1]}>
                  {p.name}
                </text>
              </g>
              <use href={href} className="hit" />
            </g>
          )
        })}
      </svg>
    </div>
  )
}
