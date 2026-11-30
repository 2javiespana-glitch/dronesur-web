'use client'

import Link from 'next/link'
import type { ComponentProps } from 'react'
import { useLocalePath } from '@/components/use-locale-path'

// Enlace a una página legal (aviso legal, privacidad, cookies) que NO te saca de la «cara» de la web en la que estás:
// desde dronesur.es/ual lleva a dronesur.es/ual/aviso-legal, y desde la web principal a dronesur.es/aviso-legal.
// Así, al volver, regresas a la misma cara y no a la otra.
export function LegalLink({ href, ...props }: ComponentProps<typeof Link> & { href: string }) {
  const localePath = useLocalePath()
  return <Link href={localePath(href)} {...props} />
}
