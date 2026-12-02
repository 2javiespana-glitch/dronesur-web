import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Admin · Packs', robots: { index: false, follow: false } }

export default function HackatonAdminLayout({ children }: { children: React.ReactNode }) {
  return children
}
