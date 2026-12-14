'use client'

import { useEffect, useState } from 'react'
import { LegalLink } from '@/components/legal-link'
import { getConsent, setConsent, OPEN_EVENT, type Consent } from '@/lib/consent'
import { useSite } from '@/components/site-provider'

// Rechazar, Configurar y Aceptar tienen EXACTAMENTE el mismo aspecto y están en la misma capa:
// es lo que exige la guía de cookies de la AEPD (rechazar no puede ser más difícil que aceptar).
// No cambies el estilo de uno sin el de los demás.
const BUTTON =
  'flex-1 rounded-full border border-border bg-background px-4 py-2.5 text-sm font-semibold text-foreground transition hover:bg-muted'

// Interruptor de la pantalla «Configurar». Las estadísticas empiezan DESACTIVADAS (el consentimiento no puede venir premarcado).
function Switch({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean
  onChange?: (v: boolean) => void
  disabled?: boolean
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange?.(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition ${checked ? 'bg-[var(--gold)]' : 'bg-muted'} ${
        disabled ? 'cursor-not-allowed opacity-60' : ''
      }`}
    >
      <span
        className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${
          checked ? 'left-[22px]' : 'left-0.5'
        }`}
      />
    </button>
  )
}

export function CookieBanner() {
  const [visible, setVisible] = useState(false)
  const [view, setView] = useState<'main' | 'config'>('main')
  const [stats, setStats] = useState(false)
  const { lang } = useSite()
  const en = lang === 'en'

  useEffect(() => {
    if (getConsent() === null) setVisible(true)
    const reopen = () => {
      // Al volver a abrirlo, el interruptor muestra la elección actual.
      setStats(getConsent() === 'accepted')
      setView('main')
      setVisible(true)
    }
    window.addEventListener(OPEN_EVENT, reopen)
    return () => window.removeEventListener(OPEN_EVENT, reopen)
  }, [])

  if (!visible) return null

  const choose = (value: Consent) => {
    setConsent(value)
    setVisible(false)
    setView('main')
  }

  return (
    <div
      role="dialog"
      aria-label={en ? 'Cookie notice' : 'Aviso de cookies'}
      className="fixed inset-x-3 bottom-3 z-[300] mx-auto max-h-[calc(100svh-1.5rem)] max-w-xl overflow-y-auto overscroll-contain rounded-2xl border border-border bg-card p-5 shadow-2xl sm:inset-x-auto sm:bottom-4 sm:left-4 sm:mx-0"
    >
      {view === 'main' ? (
        <>
          <p className="text-sm font-semibold">{en ? 'Cookies and storage' : 'Cookies y almacenamiento'}</p>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            {en ? (
              <>
                This website (Dronesur) uses essential technical storage of its own (for example, to remember your theme
                and accessibility options). If you accept, we also use our own and third-party (Google) cookies to measure
                visits statistically, without identifying you, so we can improve the website. You can accept, reject or
                configure them just as easily, and change your mind whenever you like. More information in the{' '}
                <LegalLink href="/politica-de-cookies" className="underline hover:text-gold">
                  Cookie Policy
                </LegalLink>
                .
              </>
            ) : (
              <>
                Esta web (Dronesur) usa almacenamiento técnico propio imprescindible (por ejemplo, para recordar tu tema
                y tus opciones de accesibilidad). Si lo aceptas, también usamos cookies propias y de terceros (Google)
                para medir las visitas de forma estadística y sin identificarte, y así mejorar la web. Puedes aceptar,
                rechazar o configurar con la misma facilidad, y cambiar de opinión cuando quieras. Más información en la{' '}
                <LegalLink href="/politica-de-cookies" className="underline hover:text-gold">
                  Política de cookies
                </LegalLink>
                .
              </>
            )}
          </p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:gap-3">
            <button type="button" onClick={() => choose('rejected')} className={BUTTON}>
              {en ? 'Reject' : 'Rechazar'}
            </button>
            <button
              type="button"
              onClick={() => {
                setStats(getConsent() === 'accepted')
                setView('config')
              }}
              className={BUTTON}
            >
              {en ? 'Configure' : 'Configurar'}
            </button>
            <button type="button" onClick={() => choose('accepted')} className={BUTTON}>
              {en ? 'Accept' : 'Aceptar'}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm font-semibold">{en ? 'Configure cookies' : 'Configurar cookies'}</p>

          <div className="mt-3 space-y-3">
            <div className="flex items-start justify-between gap-4 rounded-xl border border-border p-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">{en ? 'Necessary' : 'Necesarias'}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {en
                    ? 'Essential for the website to work and to remember your preferences (theme, accessibility, this choice). Always on.'
                    : 'Imprescindibles para que la web funcione y recuerde tus preferencias (tema, accesibilidad, esta elección). Siempre activas.'}
                </p>
              </div>
              <Switch checked disabled label={en ? 'Necessary cookies (always on)' : 'Cookies necesarias (siempre activas)'} />
            </div>

            <div className="flex items-start justify-between gap-4 rounded-xl border border-border p-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">{en ? 'Statistics' : 'Estadísticas'}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {en
                    ? 'They help us know how many people visit and from which areas, statistically and without identifying you (Google Analytics, Vercel and our own visit count).'
                    : 'Nos ayudan a saber cuántas personas nos visitan y desde qué zonas, de forma estadística y sin identificarte (Google Analytics, Vercel y nuestro propio recuento de visitas).'}
                </p>
              </div>
              <Switch checked={stats} onChange={setStats} label={en ? 'Statistics cookies' : 'Cookies de estadísticas'} />
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:gap-3">
            <button type="button" onClick={() => choose(stats ? 'accepted' : 'rejected')} className={BUTTON}>
              {en ? 'Accept selection' : 'Aceptar la selección'}
            </button>
            <button type="button" onClick={() => choose('accepted')} className={BUTTON}>
              {en ? 'Accept all' : 'Aceptar todas'}
            </button>
          </div>
          <button
            type="button"
            onClick={() => setView('main')}
            className="mt-3 text-xs font-medium text-muted-foreground underline underline-offset-2 transition hover:text-gold"
          >
            {en ? '← Back' : '← Volver'}
          </button>
        </>
      )}
    </div>
  )
}
