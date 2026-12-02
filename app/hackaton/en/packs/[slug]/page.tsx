import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { SiteHeader } from '@/components/site-header'
import { CategoryDetail } from '@/components/category-detail'
import { SiteFooter } from '@/components/contact-footer'
import { WhatsAppFab } from '@/components/whatsapp-fab'
import { CookieBanner } from '@/components/cookie-banner'
import { loadCategoriesSafe, loadGallery } from '@/lib/page-data'

// Página de un pack (en): lee los packs, fotos y vídeos de /hackaton (nunca los de dronesur.es).
export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const pack = (await loadCategoriesSafe('hackaton')).find((c) => c.slug === slug)
  if (!pack || pack.visible === false) return { title: 'Page not found' }
  return { title: `${pack.title.en || pack.title.es}` }
}

export default async function HackatonPackPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const pack = (await loadCategoriesSafe('hackaton')).find((c) => c.slug === slug)
  if (!pack || pack.visible === false) notFound()

  const { media, albums } = await loadGallery(slug, 'hackaton')

  return (
    <>
      <SiteHeader />
      <CategoryDetail key={pack.slug} category={pack} initialMedia={media} initialAlbums={albums} />
      <SiteFooter />
      <WhatsAppFab />
      <CookieBanner />
    </>
  )
}
