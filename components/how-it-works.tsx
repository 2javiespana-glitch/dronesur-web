'use client'

import { ListChecks } from 'lucide-react'
import { useSite } from '@/components/site-provider'

// «¿Cómo funciona?»: tres pasos para quitar la duda de qué pasa después de pedir presupuesto.
// Es una ventanita igual que la de «Dónde volamos» y va justo encima de ella
// (ver components/coverage-services.tsx). No lleva botón: el de presupuesto ya sale en otros sitios de la web.
export function HowItWorksCard() {
  const { lang } = useSite()
  const en = lang === 'en'

  const steps = en
    ? [
        {
          title: 'Tell us what you need',
          text: 'Choose a service and tell us your idea: what you want to film, where and when.',
        },
        {
          title: 'We reply with a quote within 24 h',
          text: 'No strings attached. We tell you the price, a possible date and what is included.',
        },
        {
          title: 'We fly and deliver the material',
          text: 'We handle the permits and the flight, and deliver the material on a USB drive or by digital link.',
        },
      ]
    : [
        {
          title: 'Cuéntanos qué necesitas',
          text: 'Elige un servicio y explícanos tu idea: qué quieres grabar, dónde y para cuándo.',
        },
        {
          title: 'Te respondemos con presupuesto en 24 h',
          text: 'Sin compromiso. Te decimos el precio, una fecha posible y qué incluye.',
        },
        {
          title: 'Volamos y te entregamos el material',
          text: 'Nos encargamos de los permisos y del vuelo, y te entregamos el material en USB o por enlace digital.',
        },
      ]

  return (
    <div id="como-funciona" className="rounded-2xl border border-border bg-card p-8">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--gold)]/15 text-gold">
          <ListChecks className="h-5 w-5" />
        </span>
        <h3 className="text-xl font-bold">{en ? 'How does it work?' : '¿Cómo funciona?'}</h3>
      </div>
      <p className="mt-4 text-muted-foreground">
        {en ? 'Ordering your aerial video or photos is simple.' : 'Pedir tu vídeo o tus fotos aéreas es muy sencillo.'}
      </p>

      <ol className="mt-6 grid gap-6 md:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.title} className="flex items-start gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--gold)] text-sm font-extrabold text-[var(--gold-foreground)]">
              {i + 1}
            </span>
            <div className="min-w-0">
              <h4 className="text-sm font-bold">{s.title}</h4>
              <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
