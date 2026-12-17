'use client'

import { useEffect, useState } from 'react'
import { useA11y } from '@/components/accessibility-provider'

// Cuenta atrás hasta el fin de la oferta (se programa en el admin). Se dibuja solo en el navegador (empieza vacía)
// para que no desajuste lo que el servidor ya mandó. Cuando llega a cero, la portada oculta la oferta entera.
export function Countdown({ endsAt, en, compact = false }: { endsAt: number; en: boolean; compact?: boolean }) {
  const [left, setLeft] = useState<number | null>(null)
  const { reduceMotion } = useA11y()

  useEffect(() => {
    const tick = () => setLeft(Math.max(0, endsAt - Date.now()))
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [endsAt])

  if (left === null) return null
  const total = Math.floor(left / 1000)
  const units = [
    { value: Math.floor(total / 86400), label: en ? 'days' : 'días' },
    { value: Math.floor((total % 86400) / 3600), label: en ? 'hours' : 'horas' },
    { value: Math.floor((total % 3600) / 60), label: en ? 'min' : 'min' },
    { value: total % 60, label: en ? 'sec' : 'seg' },
  ]

  return (
    <div className={compact ? 'mt-3' : 'mt-5'}>
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {en ? 'The offer ends in' : 'La oferta termina en'}
      </p>
      <div role="timer" aria-live="off" className={`mt-2 grid grid-cols-4 gap-2 ${compact ? 'max-w-[15rem]' : 'max-w-xs'}`}>
        {units.map((u) => (
          <div key={u.label} className="rounded-xl border border-[var(--gold)]/40 bg-background/60 px-2 py-2 text-center">
            {/* Con key = el valor, la cifra se vuelve a crear al cambiar y parpadea (sin movimiento reducido). */}
            <p
              key={u.value}
              className={`font-mono font-semibold tabular-nums text-gold ${reduceMotion ? '' : 'tick-flash'} ${compact ? 'text-lg' : 'text-2xl'}`}
            >
              {String(u.value).padStart(2, '0')}
            </p>
            <p className="text-[11px] text-muted-foreground">{u.label}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
