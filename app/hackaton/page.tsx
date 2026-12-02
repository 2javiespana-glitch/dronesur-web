import { HomePage } from '@/components/home-page'
import { loadHomeData } from '@/lib/home-data'

// Portada de la web de packs: dronesur.es/hackaton. Misma portada que la de siempre, pero lee SOLO los datos de /hackaton.
export const dynamic = 'force-dynamic'

export default async function HackatonHome() {
  return <HomePage data={await loadHomeData({ site: 'hackaton' })} />
}
