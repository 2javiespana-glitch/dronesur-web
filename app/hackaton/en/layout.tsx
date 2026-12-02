import { LangOverride } from '@/components/site-provider'

// Todo lo que cuelga de /hackaton/en se muestra en inglés.
export default function HackatonEnglishLayout({ children }: { children: React.ReactNode }) {
  return <LangOverride lang="en">{children}</LangOverride>
}
