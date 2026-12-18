'use client'

import Image from 'next/image'
import { useSite } from '@/components/site-provider'
import { type SiteContent, localizedOr, optimizeImage } from '@/lib/site-content'
import { CountUpText, Reveal } from '@/components/reveal'
import { useHasTransparency } from '@/components/use-has-transparency'

// Los textos y la foto se pueden cambiar desde el admin ("Sobre Dronesur").
// Si no has puesto nada, se usan los textos de siempre.
export function AboutSection({ content }: { content: SiteContent['about'] }) {
  const { t, lang } = useSite()

  // Si la imagen es un PNG/WebP sin fondo, se enseña tal cual (sin cuadro, sin borde y sin recortar).
  const noBackground = useHasTransparency(content.image) === true

  const p1 = localizedOr(content.p1, lang) || t('about.p1')
  const p2 = localizedOr(content.p2, lang) || t('about.p2')

  const stats = [
    { value: '6', label: t('about.stat1') },
    { value: '4K', label: t('about.stat2') },
    { value: '48h', label: t('about.stat3') },
  ]

  return (
    <section id="sobre" className="px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto grid max-w-7xl gap-x-10 gap-y-8 lg:grid-cols-2 lg:gap-y-0">
        {/* 1) Título: en móvil va arriba del todo; en ordenador queda en la columna derecha */}
        <Reveal className="lg:col-start-2 lg:row-start-1 lg:self-end">
          <h2 className="text-3xl font-extrabold sm:text-4xl">{t('about.title')}</h2>
          <div className="mt-5 h-1 w-16 rounded-full bg-[var(--gold)]" />
        </Reveal>

        {/* 2) Foto: cuadrada (así entra entero un logo o una foto cuadrada) y sin degradado encima. Debajo del título en móvil; a la izquierda, ocupando todo el alto, en ordenador */}
        <Reveal
          className={`relative aspect-square lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:self-center ${
            noBackground ? '' : 'overflow-hidden rounded-3xl border border-border'
          }`}
        >
          {content.image ? (
            <Image
              src={optimizeImage(content.image, 1200)}
              alt="Dronesur — vuelo sobre el sur de España"
              fill
              unoptimized
              sizes="(max-width: 1024px) 100vw, 50vw"
              className={noBackground ? 'object-contain' : 'object-cover'}
            />
          ) : (
            // Mientras no subas una foto, se ve esto en vez de una imagen rota.
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0b0e14] to-[#1a1f2b]">
              <span className="text-2xl font-extrabold tracking-wide text-white/60 sm:text-3xl">
                Drone<span className="text-gold">sur</span>
              </span>
            </div>
          )}
        </Reveal>

        {/* 3) Textos y cifras */}
        <Reveal delay={120} className="lg:col-start-2 lg:row-start-2 lg:self-start">
          <p className="whitespace-pre-line leading-relaxed text-muted-foreground lg:mt-6">{p1}</p>
          <p className="mt-4 whitespace-pre-line leading-relaxed text-muted-foreground">{p2}</p>

          <div className="mt-8 grid grid-cols-3 gap-2 sm:gap-4">
            {stats.map((s) => (
              <div
                key={s.label}
                className="min-w-0 rounded-2xl border border-border bg-card p-3 text-center sm:p-4"
              >
                {/* Las cifras suben desde 0 cuando aparecen en pantalla */}
                <p className="text-2xl font-extrabold text-gold sm:text-3xl">
                  <CountUpText value={s.value} />
                </p>
                <p className="mt-1 break-words text-xs text-muted-foreground">{s.label}</p>
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  )
}
