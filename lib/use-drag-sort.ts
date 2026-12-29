'use client'

import { useRef, useState } from 'react'

// Ordenar manteniendo pulsado y arrastrando (dedo o ratón). El agarre lleva `handleProps(clave)` y cada elemento
// ordenable lleva `data-sort-key={clave}`. Al soltar encima de otro se llama a `onDrop(desde, hasta)`.
export function useDragSort(onDrop: (from: string, to: string) => void) {
  const [dragKey, setDragKey] = useState<string | null>(null)
  const [overKey, setOverKey] = useState<string | null>(null)
  const from = useRef<string | null>(null)
  const over = useRef<string | null>(null)

  const end = (drop: boolean) => {
    const a = from.current
    const b = over.current
    from.current = null
    over.current = null
    setDragKey(null)
    setOverKey(null)
    if (drop && a && b && a !== b) onDrop(a, b)
  }

  const handleProps = (key: string) => ({
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      e.currentTarget.setPointerCapture(e.pointerId)
      from.current = key
      setDragKey(key)
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      if (from.current !== key) return
      const el = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>(
        '[data-sort-key]',
      )
      over.current = el?.dataset.sortKey ?? null
      setOverKey(over.current)
      // Cerca del borde de la pantalla, la página se desplaza sola.
      if (e.clientY < 90) window.scrollBy({ top: -14, behavior: 'instant' })
      else if (e.clientY > window.innerHeight - 90) window.scrollBy({ top: 14, behavior: 'instant' })
    },
    onPointerUp: () => end(true),
    onPointerCancel: () => end(false),
  })

  const itemClass = (key: string) =>
    `${dragKey === key ? 'opacity-40' : ''} ${
      dragKey && overKey === key && dragKey !== key ? 'ring-2 ring-[var(--gold)] ring-offset-2 ring-offset-background' : ''
    }`

  return { handleProps, itemClass }
}
