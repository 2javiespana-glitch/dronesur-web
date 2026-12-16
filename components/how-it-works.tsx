'use client'

import { useSite } from '@/components/site-provider'
import { useQuote } from '@/components/quote-modal'

// «¿Cómo funciona?»: tres pasos para quitar la duda de qué pasa después de pedir presupuesto.
// Va justo debajo de los servicios, con el botón de presupuesto al final.
export function HowItWorks() {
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
    <section id="como-funciona" className="px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="text-center">
          <h2 className="text-3xl font-extrabold sm:text-4xl">{en ? 'How does it work?' : '¿Cómo funciona?'}</h2>
          <div className="mx-auto mt-5 h-1 w-16 rounded-full bg-[var(--gold)]" />
          <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
            {en ? 'Ordering your aerial video or photos is simple.' : 'Pedir tu vídeo o tus fotos aéreas es muy sencillo.'}
          </p>
        </div>

        <ol className="mt-10 grid gap-4 md:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className="rounded-2xl border border-border bg-card p-6">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--gold)] text-lg font-extrabold text-[var(--gold-foreground)]">
                {i + 1}
              </span>
              <h3 className="mt-4 text-lg font-bold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
            </li>
          ))}
        </ol>

        <div className="mt-10 text-center">
          <button
            type="button"
            onClick={() => open({ discount: true })}
            className="rounded-full bg-[var(--gold)] px-8 py-3.5 text-sm font-semibold text-[var(--gold-foreground)] shadow-lg transition hover:bg-[var(--gold-soft)]"
          >
            {en ? 'Request a quote' : 'Pedir presupuesto'}
          </button>
        </div>
      </div>
    </section>
  )
}
