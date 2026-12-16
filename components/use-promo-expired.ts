'use client'

import { useEffect, useState } from 'react'
import { promoExpired } from '@/lib/promo-expiry'

// Devuelve true en cuanto llega la hora de fin de la oferta, aunque la persona tenga la página abierta desde antes:
// así la oferta desaparece sola, sin recargar. Sin fecha de fin devuelve siempre false.
// Empieza en false (igual que lo que el servidor ya dibujó) y se corrige al montar, para no desajustar la página.
export function usePromoExpired(endsAt: number | null | undefined): boolean {
  const [expired, setExpired] = useState(false)

  useEffect(() => {
    if (typeof endsAt !== 'number') {
      setExpired(false)
      return
    }
    const check = () => {
      const done = promoExpired(endsAt)
      setExpired(done)
      return done
    }
    if (check()) return
    const id = window.setInterval(() => {
      if (check()) window.clearInterval(id)
    }, 1000)
    return () => window.clearInterval(id)
  }, [endsAt])

  return expired
}
