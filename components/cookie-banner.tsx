'use client'

import { useEffect, useState } from 'react'
import { LegalLink } from '@/components/legal-link'
import { getConsent, setConsent, OPEN_EVENT, type Consent } from '@/lib/consent'
import { useSite } from '@/components/site-provider'

// Aceptar y Rechazar tienen EXACTAMENTE el mismo aspecto y están en la misma capa:
// es lo que exige la guía de cookies de la AEPD. No cambies el estilo de uno sin el otro.
const BUTTON =
  'flex-1 rounded-full border border-border bg-background px-5 py-2.5 text-sm font-semibold text-foreground transition hover:bg-muted'

export function CookieBanner() {
  const [visible, setVisible] = useState(false)
  const { lang } = useSite()
  const en = lang === 'en'

  useEffect(() => {
    if (getConsent() === null) setVisible(true)
    const reopen = () => setVisible(true)
    window.addEventListener(OPEN_EVENT, reopen)
    return () => window.removeEventListener(OPEN_EVENT, reopen)
  }, [])

  if (!visible) return null

  const choose = (value: Consent) => {
    setConsent(value)
    setVisible(false)
  }

  return (
    <div
      role="dialog"
      aria-label={en ? 'Cookie notice' : 'Aviso de cookies'}
      className="fixed inset-x-3 bottom-3 z-[300] mx-auto max-h-[calc(100svh-1.5rem)] max-w-xl overflow-y-auto overscroll-contain rounded-2xl border border-border bg-card p-5 shadow-2xl sm:inset-x-auto sm:bottom-4 sm:left-4 sm:mx-0"
    >
      <p className="text-sm font-semibold">{en ? 'Cookies and storage' : 'Cookies y almacenamiento'}</p>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
        {en ? (
          <>
            This website (Dronesur) uses essential technical storage of its own (for example, to remember your theme
            and accessibility options). If you accept, we also use our own and third-party (Google) cookies to measure
            visits statistically, without identifying you, so we can improve the website. You can accept or reject
            them just as easily, and change your mind whenever you like. More information in the{' '}
            <LegalLink href="/politica-de-cookies" className="underline hover:text-gold">
              Cookie Policy
            </LegalLink>
            .
          </>
        ) : (
          <>
            Esta web (Dronesur) usa almacenamiento técnico propio imprescindible (por ejemplo, para recordar tu tema
            y tus opciones de accesibilidad). Si lo aceptas, también usamos cookies propias y de terceros (Google)
            para medir las visitas de forma estadística y sin identificarte, y así mejorar la web. Puedes aceptar o
            rechazar con la misma facilidad, y cambiar de opinión cuando quieras. Más información en la{' '}
            <LegalLink href="/politica-de-cookies" className="underline hover:text-gold">
              Política de cookies
            </LegalLink>
            .
          </>
        )}
      </p>
      <div className="mt-4 flex gap-3">
        <button type="button" onClick={() => choose('rejected')} className={BUTTON}>
          {en ? 'Reject' : 'Rechazar'}
        </button>
        <button type="button" onClick={() => choose('accepted')} className={BUTTON}>
          {en ? 'Accept' : 'Aceptar'}
        </button>
      </div>
    </div>
  )
}
