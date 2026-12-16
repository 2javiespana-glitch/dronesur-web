'use client'

import { useSite } from '@/components/site-provider'
import { useQuote } from '@/components/quote-modal'

// «¿Cómo funciona?»: tres pasos para quitar la duda de qué pasa después de pedir presupuesto.
// Va dentro de la ventanita «Dónde volamos» (components/coverage-services.tsx), debajo de las provincias,
// con el botón de presupuesto al final.
export function HowItWorksCompact() {
  const { lang } = useSite()
  const { open } = useQuote()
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
    <div id="como-funciona" className="mt-8 border-t border-border pt-6">
      <h4 className="text-lg font-bold">{en ? 'How does it work?' : '¿Cómo funciona?'}</h4>
      <p className="mt-1 text-sm text-muted-foreground">
        {en ? 'Ordering your aerial video or photos is simple.' : 'Pedir tu vídeo o tus fotos aéreas es muy sencillo.'}
      </p>

      <ol className="mt-5 space-y-4">
        {steps.map((s, i) => (
          <li key={s.title} className="flex items-start gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--gold)] text-sm font-extrabold text-[var(--gold-foreground)]">
              {i + 1}
            </span>
            <div className="min-w-0">
              <h5 className="text-sm font-bold">{s.title}</h5>
              <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
            </div>
          </li>
        ))}
      </ol>

      <button
        type="button"
        onClick={() => open({ discount: true })}
        className="mt-6 rounded-full bg-[var(--gold)] px-7 py-3 text-sm font-semibold text-[var(--gold-foreground)] shadow-lg transition hover:bg-[var(--gold-soft)]"
      >
        {en ? 'Request a quote' : 'Pedir presupuesto'}
      </button>
    </div>
  )
}
