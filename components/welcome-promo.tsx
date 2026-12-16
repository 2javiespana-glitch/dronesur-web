'use client'

import { useEffect, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { useSite } from '@/components/site-provider'
import { useQuote } from '@/components/quote-modal'
import type { PromoOverride } from '@/lib/home-data'

// Cuenta atrás hasta el fin de la oferta (se programa en el admin). Se dibuja solo en el navegador (empieza vacía)
// para que no desajuste lo que el servidor ya mandó. Cuando llega a cero, la portada oculta la oferta entera.
function Countdown({ endsAt, en }: { endsAt: number; en: boolean }) {
  const [left, setLeft] = useState<number | null>(null)

  useEffect(() => {
    const tick = () => setLeft(Math.max(0, endsAt - Date.now()))
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [endsAt])

  if (left === null) return null
  const total = Math.floor(left / 1000)
  const units = [
    { value: Math.floor(total / 86400), label: en ? 'days' : 'días' },
    { value: Math.floor((total % 86400) / 3600), label: en ? 'hours' : 'horas' },
    { value: Math.floor((total % 3600) / 60), label: en ? 'min' : 'min' },
    { value: total % 60, label: en ? 'sec' : 'seg' },
  ]

  return (
    <div className="mt-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {en ? 'The offer ends in' : 'La oferta termina en'}
      </p>
      <div role="timer" aria-live="off" className="mt-2 grid max-w-xs grid-cols-4 gap-2">
        {units.map((u) => (
          <div key={u.label} className="rounded-xl border border-[var(--gold)]/40 bg-background/60 px-2 py-2 text-center">
            <p className="text-2xl font-extrabold tabular-nums text-gold">{String(u.value).padStart(2, '0')}</p>
            <p className="text-[11px] text-muted-foreground">{u.label}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

export function WelcomePromo({ override, endsAt }: { override: PromoOverride | null; endsAt?: number | null }) {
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
        <div className="relative overflow-hidden rounded-3xl border border-[var(--gold)]/40 bg-gradient-to-br from-[var(--gold)]/15 via-card to-card p-8 shadow-xl sm:p-12">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[var(--gold)]/20 blur-3xl" />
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
        </div>
      </div>
    </section>
  )
}
