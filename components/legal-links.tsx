'use client'

import { LegalLink } from '@/components/legal-link'
import { usePathname } from 'next/navigation'
import { openCookieSettings } from '@/lib/consent'
import { useSite } from '@/components/site-provider'
import { useA11y } from '@/components/accessibility-provider'
import { OwnershipNotice } from '@/components/content-notice'

// Barra de enlaces legales al final de TODAS las páginas de la web.
// Es lo que exige la ley: poder llegar al Aviso legal, a la Privacidad y a las Cookies
// desde cualquier sitio, y poder cambiar la elección de cookies cuando se quiera.
export function LegalLinks() {
  const { lang } = useSite()
  const { openPanel } = useA11y()
  const pathname = usePathname()
  // Este pie está fuera de las páginas /en, así que el idioma también se deduce de la dirección.
  const en = lang === 'en' || pathname === '/en' || pathname.startsWith('/en/')
  return (
    <nav
      aria-label={en ? 'Legal information' : 'Información legal'}
      className="border-t border-border bg-background px-4 pb-20 pt-5 text-center text-xs text-muted-foreground sm:pb-5"
    >
      <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-x-5 gap-y-2">
        <LegalLink href="/aviso-legal" className="transition hover:text-gold">
          {en ? 'Legal notice' : 'Aviso legal'}
        </LegalLink>
        <LegalLink href="/politica-de-privacidad" className="transition hover:text-gold">
          {en ? 'Privacy policy' : 'Política de privacidad'}
        </LegalLink>
        <LegalLink href="/politica-de-cookies" className="transition hover:text-gold">
          {en ? 'Cookie policy' : 'Política de cookies'}
        </LegalLink>
        <button type="button" onClick={openCookieSettings} className="transition hover:text-gold">
          {en ? 'Cookie settings' : 'Configurar cookies'}
        </button>
        <button type="button" onClick={openPanel} className="transition hover:text-gold">
          {en ? 'Accessibility' : 'Accesibilidad'}
        </button>
      </div>
      {/* Aviso: todo el material (vídeos y fotos) es propio, no hay material externo */}
      <OwnershipNotice en={en} variant="bar" className="mt-4" />
    </nav>
  )
}
