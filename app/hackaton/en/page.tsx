import { HomePage } from '@/components/home-page'
import { loadHomeData } from '@/lib/home-data'

export const dynamic = 'force-dynamic'

export default async function HackatonEnglishHome() {
  return <HomePage data={await loadHomeData({ site: 'hackaton' })} />
}
