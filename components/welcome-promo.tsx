'use client'

import { Sparkles } from 'lucide-react'
import { useSite } from '@/components/site-provider'
import { Countdown } from '@/components/promo-countdown'
import { useQuote } from '@/components/quote-modal'
import { useA11y } from '@/components/accessibility-provider'
import { Reveal, useInView } from '@/components/reveal'
import { ShowcaseDetail } from '@/components/showcase-section'
import type { PromoOverride } from '@/lib/home-data'
import type { ShowcaseData } from '@/lib/showcase'

// Destello dorado que cruza el banner de vez en cuando. Solo se mueve mientras el banner se ve en pantalla.
function PromoShine() {
  const { reduceMotion } = useA11y()
  const { ref, inView } = useInView<HTMLDivElement>(0.2)
  if (reduceMotion) return null
  return (
    <div ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div
        className="promo-shine absolute inset-y-0 left-0 w-1/5 bg-gradient-to-r from-transparent via-[var(--gold-soft)]/35 to-transparent"
        style={{ animationPlayState: inView ? 'running' : 'paused' }}
      />
    </div>
  )
}

// `showcase` = el detalle de la oferta (texto + carrusel). Si viene, sale dentro de este mismo recuadro.
export function WelcomePromo({
  override,
  endsAt,
  showcase,
}: {
  override: PromoOverride | null
  endsAt?: number | null
  showcase?: ShowcaseData | null
}) {
  const { t, lang } = useSite()
  const { open } = useQuote()
  // Insignia, título y botón: si los dejas en blanco en el admin, se usa el texto de siempre.
  // Texto descriptivo (el de debajo del título): solo aparece si lo escribes tú. En blanco = no se muestra.
  // Los textos llegan ya leídos desde el servidor (lib/home-data.ts).

  const pick = (custom: string | undefined, fallback: string) =>
    custom && custom.trim() ? custom : fallback

  const badge = pick(lang === 'en' ? override?.badgeEn : override?.badgeEs, t('promo.badge'))
  const title = pick(lang === 'en' ? override?.titleEn : override?.titleEs, t('promo.title'))
  const text = ((lang === 'en' ? override?.textEn : override?.textEs) ?? '').trim()
  // Letra pequeña (condiciones del descuento): solo aparece si la escribes en el admin.
  const finePrint = ((lang === 'en' ? override?.finePrintEn : override?.finePrintEs) ?? '').trim()
  // Botón: si lo dejas en blanco en el admin, sale «¡Vamos allá!» / «Let’s go!».
  const cta = pick(
    lang === 'en' ? override?.ctaEn : override?.ctaEs,
    lang === 'en' ? 'Let’s go!' : '¡Vamos allá!',
  )

  return (
    <section id="promociones" className="relative px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <Reveal className="relative overflow-hidden rounded-3xl border border-[var(--gold)]/40 bg-gradient-to-br from-[var(--gold)]/15 via-card to-card p-8 shadow-xl sm:p-12">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[var(--gold)]/20 blur-3xl" />
          <PromoShine />
          <div className="relative flex flex-col items-start gap-6 md:flex-row md:items-center md:justify-between">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full bg-[var(--gold)] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[var(--gold-foreground)]">
                <Sparkles className="h-3.5 w-3.5" />
                {badge}
              </span>
              <h2 className="mt-4 text-3xl font-extrabold sm:text-4xl">
                <span className="text-gold">{title}</span>
              </h2>
              {text && (
                <p className="mt-3 text-pretty text-base text-muted-foreground sm:text-lg">
                  {text}
                </p>
              )}
              {typeof endsAt === 'number' && <Countdown endsAt={endsAt} en={lang === 'en'} />}
              {finePrint && (
                <p className="mt-3 whitespace-pre-line text-pretty text-xs text-muted-foreground/80">
                  {finePrint}
                </p>
              )}
            </div>
            <button
              onClick={() => open({ discount: true })}
              className="shrink-0 rounded-full bg-[var(--gold)] px-7 py-3.5 text-sm font-semibold text-[var(--gold-foreground)] shadow-lg transition hover:bg-[var(--gold-soft)]"
            >
              {cta}
            </button>
          </div>
          {showcase && <ShowcaseDetail data={showcase} />}
        </Reveal>
      </div>
    </section>
  )
}
