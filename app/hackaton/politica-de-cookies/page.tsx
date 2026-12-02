import type { Metadata } from 'next'
import Page, { metadata as base } from '@/app/politica-de-cookies/page'

// La misma página legal, dentro de la web /hackaton (dronesur.es/ual/politica-de-cookies), para que quien llega desde la web con
// oferta no salte a la otra cara. No se indexa (igual que todo lo de /hackaton): la que sale en Google es la principal.
export const metadata: Metadata = { ...base, robots: { index: false, follow: false } }

export default Page
