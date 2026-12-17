'use client'

import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Lightbulb } from 'lucide-react'
import { useSite } from '@/components/site-provider'
import { useLocalePath } from '@/components/use-locale-path'
import { useQuote } from '@/components/quote-modal'
import type { Category } from '@/lib/content'
import { optimizeImage } from '@/lib/site-content'
import { Reveal } from '@/components/reveal'
import { ViewfinderCorners } from '@/components/viewfinder'

// Las categorías (ya sin las ocultas) y sus portadas llegan desde el servidor (lib/home-data.ts).
export function Categories({
  categories,
  covers,
}: {
  categories: Category[]
  covers: Record<string, string>
}) {
  const { t, tl } = useSite()
  const localePath = useLocalePath()
  const { open } = useQuote()
  if (categories.length === 0) return null

  return (
    <section id="servicios" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <Reveal className="mx-auto mb-12 max-w-2xl text-center">
        <h2 className="text-3xl font-extrabold sm:text-4xl">{t('cat.title')}</h2>
        <p className="mt-3 text-muted-foreground">{t('cat.subtitle')}</p>
        <div className="mx-auto mt-5 h-px w-16 bg-[var(--gold)]" />
      </Reveal>

      <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((cat, i) => {
          // Precio de la tarjeta: si lo dejas en blanco en el admin, no se muestra la insignia amarilla.
          const price = tl(cat.price).trim()
          return (
          // Las tarjetas entran una detrás de otra (retraso según su columna) y reaccionan al tocarlas:
          // con ratón «saltan» hacia arriba (con una sombra neutra, sin borde dorado); en móvil se hunden un poco al pulsar.
          <Reveal
            as="article"
            key={cat.slug}
            delay={(i % 3) * 90}
            className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all duration-300 hover:-translate-y-3 hover:shadow-[0_28px_40px_-18px_rgba(0,0,0,0.65)] active:scale-[0.98]"
          >
            <Link
              href={localePath(`/servicios/${cat.slug}`)}
              className="relative block aspect-[21/9] overflow-hidden"
            >
              <Image
                // La portada subida a Cloudinary se pide a 1200 px de ancho máx. y comprimida (antes, a tamaño original).
                src={covers[cat.slug] ? optimizeImage(covers[cat.slug], 1200) : cat.image || '/placeholder.svg'}
                alt={tl(cat.title)}
                fill
                sizes="(max-width: 768px) 100vw, 33vw"
                className="object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
              <ViewfinderCorners />
              {price && (
                <span className="absolute bottom-3.5 left-5 rounded-sm bg-black/55 px-2.5 py-1 font-mono text-[11px] font-medium tracking-wide text-white backdrop-blur-sm">
                  {price}
                </span>
              )}
            </Link>

            <div className="flex flex-1 flex-col p-5">
              <h3 className="text-lg font-semibold leading-snug">{tl(cat.title)}</h3>
              <p className="mt-2 flex-1 text-sm text-muted-foreground">
                {tl(cat.short)}
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <Link
                  href={localePath(`/servicios/${cat.slug}`)}
                  className="inline-flex flex-1 basis-[8.5rem] items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-border px-4 py-2 text-xs font-semibold transition hover:border-[var(--gold)] hover:text-gold"
                >
                  {t('cat.view')}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <button
                  onClick={() => open({ service: tl(cat.title) })}
                  className="inline-flex flex-1 basis-[8.5rem] items-center justify-center whitespace-nowrap rounded-md bg-[var(--gold)] px-4 py-2 text-xs font-semibold text-[var(--gold-foreground)] transition hover:bg-[var(--gold-soft)]"
                >
                  {t('cat.quote')}
                </button>
              </div>
            </div>
          </Reveal>
          )
        })}

        {/* Tarjeta final: «¿No encuentras tu caso?». No es una categoría con página propia: abre el presupuesto. */}
        <Reveal
          as="article"
          delay={(categories.length % 3) * 90}
          className="group relative flex min-h-[18rem] flex-col justify-center overflow-hidden rounded-2xl border border-[var(--gold)]/35 bg-card p-7 transition-all duration-300 hover:-translate-y-3 hover:shadow-[0_28px_40px_-18px_rgba(0,0,0,0.65)] active:scale-[0.98] sm:p-8"
        >
          <div className="relative flex flex-col items-start">
            <span className="inline-flex items-center gap-2 rounded-sm border border-[var(--gold)]/50 px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-widest text-gold">
              <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
              {t('cat.custom.badge')}
            </span>
            <h3 className="mt-5 text-3xl font-extrabold leading-tight">
              {t('cat.custom.title')}
            </h3>
            <p className="mt-4 text-pretty text-sm leading-relaxed text-muted-foreground sm:text-base">
              {t('cat.custom.text')}
            </p>
            <button
              onClick={() => open()}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-md bg-[var(--gold)] px-6 py-3 text-sm font-semibold text-[var(--gold-foreground)] shadow-lg transition hover:bg-[var(--gold-soft)] sm:w-auto"
            >
              {t('cat.custom.cta')}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
