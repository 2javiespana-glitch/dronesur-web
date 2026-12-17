'use client'

import { Check, MapPin } from 'lucide-react'
import { useSite } from '@/components/site-provider'
import { SITE } from '@/lib/content'
import { HowItWorksCard } from '@/components/how-it-works'
import { Reveal, delayStyle, phaseClass, useReveal } from '@/components/reveal'

// Coordenadas de cada capital de provincia (detalle de «instrumento de vuelo»).
const COORDS: Record<string, [string, string]> = {
  Almería: ['36.84', '2.46'],
  Granada: ['37.18', '3.60'],
  Málaga: ['36.72', '4.42'],
  Jaén: ['37.77', '3.79'],
  Cádiz: ['36.53', '6.29'],
  Murcia: ['37.99', '1.13'],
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
          <div className="mx-auto mt-5 h-px w-16 bg-[var(--gold)]" />
        </Reveal>

        <div className="space-y-8">
          {/* ¿Cómo funciona?: ventanita justa encima de «Dónde volamos» */}
          <HowItWorksCard />

          <div className="grid gap-8 lg:grid-cols-2">
            {/* Coverage */}
            <Reveal className="rounded-2xl border border-border bg-card p-8">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-md bg-[var(--gold)]/15 text-gold">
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
                    className={`inline-flex items-center gap-2 rounded-md border border-[var(--gold)]/30 bg-[var(--gold)]/10 px-4 py-2 text-sm font-semibold ${phaseClass(phase)}`}
                  >
                    <span className="relative flex h-4 w-4 items-center justify-center">
                      <span aria-hidden="true" className="rv-ping absolute inset-0 rounded-full bg-[var(--gold)]/60" />
                      <MapPin className="relative h-4 w-4 text-gold" />
                    </span>
                    {prov}
                    {COORDS[prov] && (
                      <span className="hidden font-mono text-[10px] font-normal tracking-wide text-muted-foreground sm:inline">
                        {COORDS[prov][0]}° N · {COORDS[prov][1]}° {lang === 'en' ? 'W' : 'O'}
                      </span>
                    )}
                  </span>
                ))}
              </div>
            </Reveal>

            {/* Included services */}
            <Reveal delay={120} className="rounded-2xl border border-border bg-card p-8">
              <h3 className="text-xl font-bold">
                {lang === 'en' ? 'What service am I paying for?' : '¿Qué servicio estás pagando?'}
              </h3>
              <ul className="mt-6 space-y-4">
                {included.map((key) => (
                  <li key={key} className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--gold)] text-[var(--gold-foreground)]">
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
