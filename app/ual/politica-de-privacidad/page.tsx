import type { Metadata } from 'next'
import Page, { metadata as base } from '@/app/politica-de-privacidad/page'

// La misma página legal, dentro de la cara /ual (dronesur.es/ual/politica-de-privacidad), para que quien llega desde la web con
// oferta no salte a la otra cara. No se indexa (igual que todo lo de /ual): la que sale en Google es la principal.
export const metadata: Metadata = { ...base, robots: { index: false, follow: false } }

export default Page
