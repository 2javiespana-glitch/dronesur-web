'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Mail } from 'lucide-react'
import { useSite } from '@/components/site-provider'
import { useQuote } from '@/components/quote-modal'
import { InstagramIcon, WhatsAppIcon } from '@/components/icons'
import { SITE } from '@/lib/content'
import { LEGAL } from '@/lib/legal'
import { openEmail } from '@/lib/email-link'

// Correo al que escribe la gente. Es el de lib/legal.ts (el mismo del aviso legal): si cambia ahí, cambia aquí.
const CONTACT_EMAIL = LEGAL.email

export function ContactSection() {
  const { t, lang } = useSite()
  const { open } = useQuote()

  return (
    <section id="contacto" className="px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <div className="rounded-3xl border border-[var(--gold)]/30 bg-gradient-to-b from-card to-background p-8 text-center sm:p-12">
          <h2 className="text-3xl font-extrabold sm:text-4xl">{t('contact.title')}</h2>
          <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
            {t('contact.subtitle')}
          </p>
          <p className="mt-2 text-sm font-semibold text-gold">
            {lang === 'es' ? 'Te respondemos con presupuesto en 24 h' : 'We reply with a quote within 24 h'}
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap">
            <button
              onClick={() => open({ discount: true })}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#25D366] px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-[#1ebe5b]"
            >
              <WhatsAppIcon className="h-5 w-5" />
              {t('contact.whatsapp')}
            </button>
            <a
              href={SITE.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-border px-7 py-3.5 text-sm font-semibold transition hover:border-[var(--gold)] hover:text-gold"
            >
              <InstagramIcon className="h-5 w-5" />
              {t('contact.instagram')}
            </a>
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              onClick={(e) => {
                e.preventDefault()
                openEmail(CONTACT_EMAIL)
              }}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-border px-7 py-3.5 text-sm font-semibold transition hover:border-[var(--gold)] hover:text-gold"
            >
              <Mail className="h-5 w-5" />
              {lang === 'es' ? 'Escríbenos por correo' : 'Email us'}
            </a>
          </div>
          {/* La dirección escrita, por si alguien no tiene programa de correo configurado */}
          <p className="mt-5 break-all text-sm text-muted-foreground">{CONTACT_EMAIL}</p>
        </div>
      </div>
    </section>
  )
}

export function SiteFooter() {
  const { t } = useSite()
  // Enlace «Admin»: solo se ve si lo activas en el admin («Botón de admin en la web»). Apagado por defecto.
  const [showAdmin, setShowAdmin] = useState(false)
  useEffect(() => {
    let cancelled = false
    fetch('/api/public-sections')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled) setShowAdmin(data?.adminLink === true)
      })
      .catch(() => {
        // Si falla, el enlace sigue oculto.
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto flex max-w-7xl flex-col items-center gap-6 px-4 py-10 sm:px-6 md:flex-row md:justify-between lg:px-8">
        <div className="text-center md:text-left">
          <p className="text-lg font-bold">
            Drone<span className="text-gold">sur</span>
            {LEGAL.simboloMarca === '®' && (
              <sup className="ml-0.5 text-[0.55em] font-normal text-muted-foreground">®</sup>
            )}
            {/* ™ ya es un carácter pequeño y elevado: no necesita <sup> */}
            {LEGAL.simboloMarca && LEGAL.simboloMarca !== '®' && (
              <span className="ml-0.5 text-xs font-normal text-muted-foreground">
                {LEGAL.simboloMarca}
              </span>
            )}
          </p>
          <p className="mt-1 max-w-xs text-sm text-muted-foreground">
            {t('footer.tagline')}
          </p>
        </div>

        <div className="flex items-center gap-4">
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            onClick={(e) => {
              e.preventDefault()
              openEmail(CONTACT_EMAIL)
            }}
            aria-label={`Email ${CONTACT_EMAIL}`}
            className="rounded-full border border-border p-2.5 transition hover:border-[var(--gold)] hover:text-gold"
          >
            <Mail className="h-5 w-5" />
          </a>
          <a
            href={SITE.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Instagram @${SITE.instagram}`}
            className="rounded-full border border-border p-2.5 transition hover:border-[var(--gold)] hover:text-gold"
          >
            <InstagramIcon className="h-5 w-5" />
          </a>
        </div>
      </div>
      <div className="border-t border-border py-4 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} Dronesur{LEGAL.simboloMarca} · @{SITE.instagram} · {t('footer.rights')}
        {showAdmin && (
          <>
            {' · '}
            <Link href="/admin" className="underline-offset-2 transition hover:text-gold hover:underline">
              Admin
            </Link>
          </>
        )}
      </div>
    </footer>
  )
}
