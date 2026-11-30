'use client'

import Link from 'next/link'
import { useLocalePath } from '@/components/use-locale-path'
import { LangText } from '@/components/lang-text'

// «← Volver al inicio» de las páginas legales: lleva al inicio de la cara de la web desde la que se llegó
// (/ual si vienes de la web con oferta, / si vienes de la principal).
export function LegalBackLink() {
  const localePath = useLocalePath()
  return (
    <Link href={localePath('/')} className="text-sm text-muted-foreground transition hover:text-gold">
      <LangText es="← Volver al inicio" en="← Back to home" />
    </Link>
  )
}
