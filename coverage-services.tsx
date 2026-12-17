'use client'
// VERSION 4

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Check, MapPin } from 'lucide-react'
import { useSite } from '@/components/site-provider'
import { SITE } from '@/lib/content'
import { MAP_PROVINCES } from '@/lib/coverage-map-data'
import { HowItWorksCard } from '@/components/how-it-works'
import { Reveal, delayStyle, phaseClass, useReveal } from '@/components/reveal'

// Orden en el que saltan las provincias (de oeste a este).
const ORDER = ['Cádiz', 'Málaga', 'Jaén', 'Granada', 'Almería', 'Murcia']
const STEP = 220 // milisegundos entre una provincia y la siguiente (la ola)

const covered = (name: string) => (SITE.coverage as readonly string[]).includes(name)

const CSS = `
.cmap svg{display:block;width:100%;height:auto;overflow:visible}
.cmap path{stroke-linejoin:round}
.cmap .lift,.cmap .side{transition:transform .45s cubic-bezier(.3,1.8,.5,1)}
.cmap .face{stroke:#000;stroke-width:2.2;fill:#fff;transition:fill .3s}
.cmap .mesh{fill:none;stroke:#000;stroke-width:.8;opacity:.13;pointer-events:none}
.cmap .green{--idle:#e3f4e6;--dark:#0f7a37;--side:#06401c}
.cmap .yellow{--idle:#fdf4cc;--dark:#d9a400;--side:#7a5c00}
.cmap .on .face{fill:var(--idle)}
.cmap .side{fill:var(--side);opacity:0;transition:transform .45s,opacity .2s}
.cmap text{font-size:32px;font-weight:700;text-anchor:middle;pointer-events:none;fill:#1a1a1a}
.cmap .off text{fill:#777}
.cmap .hot .lift{transform:translateY(-36px)}
.cmap .hot .face{fill:var(--dark)}
.cmap .hot .side{opacity:1}
.cmap .hot .s1{transform:translateY(-24px)}
.cmap .hot .s2{transform:translateY(-12px)}
.cmap .green.hot text{fill:#fff}
.cmap .play .lift{animation:cmap-wave 1s ease-in-out var(--d)}
.cmap .play .face{animation:cmap-dark 1s ease-in-out var(--d)}
.cmap .play .side{animation:cmap-side 1s ease-in-out var(--d)}
@keyframes cmap-wave{45%{transform:translateY(-46px)}75%{transform:translateY(5px)}}
@keyframes cmap-dark{45%{fill:var(--dark)}}
@keyframes cmap-side{20%,60%{opacity:1}45%{opacity:1;transform:translateY(-30px)}}
.cmap .hit{fill:transparent;cursor:pointer}
@media (prefers-reduced-motion:reduce){.cmap *{animation:none!important;transition:none!important}}
`

function CoverageMap() {
  const { lang } = useSite()
  const ref = useRef<HTMLDivElement>(null)
  const [play, setPlay] = useState(false)
  const [hot, setHot] = useState<string | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    // La ola empieza cuando se ve buena parte del mapa y se rearma cuando sale del todo de la pantalla.
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio >= 0.6) setPlay(true)
        else if (!entry.isIntersecting) setPlay(false)
      },
      { threshold: [0, 0.6] },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <div ref={ref} className="cmap mx-auto mt-6 w-full max-w-xs">
      <style>{CSS}</style>
      <svg
        viewBox="0 0 1000 630"
        role="group"
        aria-label={lang === 'en' ? 'Map of covered provinces' : 'Mapa de provincias cubiertas'}
      >
        {MAP_PROVINCES.map((p) => {
          const on = covered(p.name)
          const color = p.name === 'Murcia' ? 'yellow' : 'green'
          const delay = Math.max(ORDER.indexOf(p.name), 0) * STEP
          return (
            <g
              key={p.name}
              className={on ? `on ${color} ${play ? 'play' : ''} ${hot === p.name ? 'hot' : ''}` : 'off'}
              style={{ '--d': `${delay}ms` } as CSSProperties}
            >
              {on && ['s1', 's2'].map((s) => <path key={s} className={`side ${s}`} d={p.d} />)}
              <g className="lift">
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
            onPointerEnter={() => setHot(p.name)}
            onPointerLeave={() => setHot(null)}
            onPointerCancel={() => setHot(null)}
          />
        ))}
      </svg>
    </div>
  )
}

export function CoverageServices() {
  const { t, lang } = useSite()
  const included = ['cover.inc1', 'cover.inc2', 'cover.inc3', 'cover.inc4', 'cover.inc5']
  // Las etiquetas de provincia entran en cascada, cada una con un pequeño anillo dorado que se «enciende».
  const { ref: provincesRef, phase } = useReveal<HTMLDivElement>()

  return (
    <section className="px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <Reveal className="mx-auto mb-12 max-w-2xl text-center">
          <h2 className="text-3xl font-extrabold sm:text-4xl">{t('cover.title')}</h2>
          <div className="mx-auto mt-5 h-1 w-16 rounded-full bg-[var(--gold)]" />
        </Reveal>

        <div className="space-y-8">
          {/* ¿Cómo funciona?: ventanita justa encima de «Dónde volamos» */}
          <HowItWorksCard />

          <div className="grid gap-8 lg:grid-cols-2">
            {/* Coverage */}
            <Reveal className="rounded-2xl border border-border bg-card p-8">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--gold)]/15 text-gold">
                  <MapPin className="h-5 w-5" />
                </span>
                <h3 className="text-xl font-bold">{t('cover.geoTitle')}</h3>
              </div>
              <p className="mt-4 text-muted-foreground">{t('cover.geoText')}</p>
              <div ref={provincesRef} className="mt-6 flex flex-wrap gap-3">
                {SITE.coverage.map((prov, i) => (
                  <span
                    key={prov}
                    style={delayStyle(150 + i * 120)}
                    className={`inline-flex items-center gap-2 rounded-full border border-[var(--gold)]/30 bg-[var(--gold)]/10 px-4 py-2 text-sm font-semibold ${phaseClass(phase)}`}
                  >
                    <span className="relative flex h-4 w-4 items-center justify-center">
                      <span aria-hidden="true" className="rv-ping absolute inset-0 rounded-full bg-[var(--gold)]/60" />
                      <MapPin className="relative h-4 w-4 text-gold" />
                    </span>
                    {prov}
                  </span>
                ))}
              </div>
              <CoverageMap />
            </Reveal>

            {/* Included services */}
            <Reveal delay={120} className="rounded-2xl border border-border bg-card p-8">
              <h3 className="text-xl font-bold">
                {lang === 'en' ? 'What service am I paying for?' : '¿Qué servicio estás pagando?'}
              </h3>
              <ul className="mt-6 space-y-4">
                {included.map((key) => (
                  <li key={key} className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--gold)] text-[var(--gold-foreground)]">
                      <Check className="h-4 w-4" />
                    </span>
                    <span className="text-sm leading-relaxed text-foreground/90">{t(key)}</span>
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  )
}
