import type { Metadata } from 'next'
import { SiteFetchScope } from '@/components/site-fetch-scope'
import { HACKATON_CONTACT } from '@/lib/hackaton-copy'

// /hackaton es otra web (con sus propios packs, fotos, reseñas y visitas, ver lib/site-scope.ts) que reutiliza todo
// el funcionamiento de dronesur.es. No debe salir en Google ni aparecer en el mapa del sitio.
export const metadata: Metadata = {
  title: `${HACKATON_CONTACT.name} | Packs de viaje`,
  description: 'Packs de viaje a medida para cada plan.',
  robots: { index: false, follow: false },
  openGraph: { title: `${HACKATON_CONTACT.name} | Packs de viaje`, siteName: HACKATON_CONTACT.name, type: 'website' },
}

export default function HackatonLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteFetchScope />
      {children}
    </>
  )
}
