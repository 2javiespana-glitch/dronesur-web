'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'

// Un apartado del admin que se abre y se cierra al tocarlo (como las «Más preguntas» de Google).
// - Cerrado, solo se ve la fila: número + título + flechita.
// - Abierto, enseña la descripción y el contenido del apartado.
// - El contenido se carga la primera vez que se abre y después se conserva (aunque lo cierres, no pierdes lo que
//   estabas escribiendo ni se vuelve a pedir nada al servidor).
export function AdminAccordion({
  id,
  n,
  title,
  desc,
  open,
  onToggle,
  children,
}: {
  id: string
  n: number
  title: string
  desc: string
  open: boolean
  onToggle: () => void
  children: ReactNode
}) {
  const rowRef = useRef<HTMLDivElement>(null)
  const [seen, setSeen] = useState(open) // ya se abrió alguna vez: se puede montar el contenido
  const first = useRef(true)

  useEffect(() => {
    if (!open) return
    setSeen(true)
    // Al abrir, la fila queda arriba de la pantalla (si no, al cerrarse el apartado anterior te quedas a mitad de página).
    if (first.current) {
      first.current = false
      return
    }
    const frame = requestAnimationFrame(() => rowRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }))
    return () => cancelAnimationFrame(frame)
  }, [open])

  return (
    <div ref={rowRef} id={id} className="scroll-mt-3 border-b border-border last:border-b-0">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        className="flex w-full items-center gap-3 px-4 py-4 text-left transition hover:bg-muted/60 sm:px-5 sm:py-5"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--gold)] text-sm font-bold text-[var(--gold-foreground)]">
          {n}
        </span>
        <span className="min-w-0 flex-1 text-base font-semibold sm:text-lg">{title}</span>
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted transition ${
            open ? 'bg-[var(--gold)]/20 text-gold' : ''
          }`}
        >
          <ChevronDown className={`h-5 w-5 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
        </span>
      </button>

      <div id={`${id}-panel`} role="region" aria-label={title} hidden={!open} className="px-4 pb-8 sm:px-5">
        <p className="text-sm text-muted-foreground">{desc}</p>
        {(seen || open) && children}
      </div>
    </div>
  )
}
