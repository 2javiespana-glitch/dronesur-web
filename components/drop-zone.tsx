'use client'

import { useEffect, useRef, useState } from 'react'
import { UploadCloud } from 'lucide-react'
import { IMAGE_EXT, VIDEO_EXT } from '@/lib/media-admin'

// Arrastrar y soltar archivos en el admin. Se usa en TODOS los sitios donde se suben fotos, vídeos o audio.
//
//   · useFileDrop(...)  → lo que necesita cualquier zona: si hay algo encima (`dragOver`) y los 4 eventos (`bind`).
//   · <DropZone>        → una caja que envuelve lo que quieras y, al arrastrar un archivo encima, se ilumina con un
//                         cartel «Suelta aquí». Dentro puedes tener botones, miniaturas, lo que sea.
//
// Detalles que antes fallaban y aquí están resueltos:
//   · No parpadea al pasar el ratón por encima de los elementos de dentro (se cuentan las entradas y salidas).
//   · Si sueltas un archivo FUERA de una zona, el navegador ya no abre la foto en la pestaña (y no pierdes el admin).
//   · Si sueltas un tipo de archivo que no vale (un PDF donde va una foto), avisa en vez de no hacer nada.
//   · Zonas dentro de zonas (un «Añadir» dentro de una sección): solo actúa la de dentro, no se sube dos veces.

const AUDIO_EXT = /\.(mp3|m4a|aac|wav|ogg|oga|flac)$/i

// ¿Encaja el archivo con un `accept` de <input type="file"> («image/*,video/*», «.glb», «audio/*»…)?
// Se mira también la extensión: en Windows algunos archivos (.heic, .mkv…) llegan con el tipo vacío.
export function matchesAccept(file: File, accept: string): boolean {
  const rules = accept
    .split(',')
    .map((r) => r.trim().toLowerCase())
    .filter(Boolean)
  if (rules.length === 0) return true
  const type = file.type.toLowerCase()
  const name = file.name.toLowerCase()
  return rules.some((rule) => {
    if (rule.startsWith('.')) return name.endsWith(rule)
    if (rule === 'image/*') return type.startsWith('image/') || IMAGE_EXT.test(name)
    if (rule === 'video/*') return type.startsWith('video/') || VIDEO_EXT.test(name)
    if (rule === 'audio/*') return type.startsWith('audio/') || AUDIO_EXT.test(name)
    if (rule.endsWith('/*')) return type.startsWith(rule.slice(0, -1))
    return type === rule
  })
}

const hasType = (e: { dataTransfer: DataTransfer | null }, type: string) =>
  !!e.dataTransfer && Array.from(e.dataTransfer.types ?? []).includes(type)

// ---------- Red de seguridad: soltar un archivo fuera de cualquier zona ----------
// Sin esto, el navegador abre el archivo en la misma pestaña y se pierde el admin (y lo que estuvieras escribiendo).
// Las zonas hacen preventDefault ellas mismas, así que aquí solo llegan los eventos que nadie ha recogido.
let guardUsers = 0
function strayGuard(e: DragEvent) {
  if (!hasType(e, 'Files') || e.defaultPrevented) return
  e.preventDefault()
  if (e.type === 'dragover' && e.dataTransfer) e.dataTransfer.dropEffect = 'none' // cursor de «aquí no»
}
function useStrayDropGuard() {
  useEffect(() => {
    if (guardUsers++ === 0) {
      window.addEventListener('dragover', strayGuard)
      window.addEventListener('drop', strayGuard)
    }
    return () => {
      if (--guardUsers === 0) {
        window.removeEventListener('dragover', strayGuard)
        window.removeEventListener('drop', strayGuard)
      }
    }
  }, [])
}

export type FileDropOptions = {
  onFiles: (files: File[]) => void
  // Enlaces soltados en lugar de archivos (por ejemplo, arrastrar una pestaña del navegador). Opcional.
  onLinks?: (urls: string[]) => void
  // Mismo formato que el `accept` de un <input type="file">. Sin él, se aceptan todos los archivos.
  accept?: string
  // false (por defecto): si sueltan varios, se usa solo el primero y se avisa.
  multiple?: boolean
  disabled?: boolean // por ejemplo, mientras hay una subida en marcha
  // Avisa de archivos que no valen. Si no se pasa, se ignoran en silencio.
  onReject?: (message: string) => void
  // Cómo llamar a lo que se espera en los avisos: «una foto», «un archivo de audio»…
  what?: string
}

export function useFileDrop({ onFiles, onLinks, accept, multiple = false, disabled = false, onReject, what }: FileDropOptions) {
  const [dragOver, setDragOver] = useState(false)
  const depth = useRef(0) // cuántos elementos de la zona (ella y sus hijos) tiene el arrastre «dentro» ahora mismo
  useStrayDropGuard()

  const wanted = (e: React.DragEvent) => hasType(e, 'Files') || (!!onLinks && (hasType(e, 'text/uri-list') || hasType(e, 'text/plain')))

  const bind = {
    onDragEnter: (e: React.DragEvent) => {
      if (!wanted(e)) return
      e.preventDefault()
      e.stopPropagation() // si hay una zona fuera de esta, solo se ilumina esta
      depth.current += 1
      if (!disabled) setDragOver(true)
    },
    onDragOver: (e: React.DragEvent) => {
      if (!wanted(e)) return
      e.preventDefault()
      e.stopPropagation()
      e.dataTransfer.dropEffect = disabled ? 'none' : 'copy'
    },
    onDragLeave: (e: React.DragEvent) => {
      if (!wanted(e)) return
      e.stopPropagation()
      depth.current = Math.max(0, depth.current - 1)
      if (depth.current === 0) setDragOver(false)
    },
    onDrop: (e: React.DragEvent) => {
      if (!wanted(e)) return
      e.preventDefault()
      e.stopPropagation() // que no la recoja también una zona exterior (se subiría dos veces)
      depth.current = 0
      setDragOver(false)
      if (disabled) return

      const dropped = Array.from(e.dataTransfer.files ?? [])
      if (dropped.length > 0) {
        let files = dropped
        if (accept) {
          const ok = dropped.filter((f) => matchesAccept(f, accept))
          const bad = dropped.filter((f) => !matchesAccept(f, accept))
          if (bad.length === 1) onReject?.(`«${bad[0].name}» no es ${what ?? 'un archivo válido'}.`)
          else if (bad.length > 1) onReject?.(`${bad.length} de los archivos no son ${what ?? 'archivos válidos'} y se han ignorado.`)
          files = ok
        }
        if (!multiple && files.length > 1) {
          onReject?.(`Aquí solo cabe un archivo: se ha usado «${files[0].name}» y se han ignorado los otros.`)
          files = files.slice(0, 1)
        }
        if (files.length > 0) onFiles(files)
        return
      }

      // Sin archivos: puede ser un enlace arrastrado desde otra pestaña.
      if (onLinks) {
        const urls = (e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain'))
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter((line) => line && !line.startsWith('#'))
        if (urls.length > 0) onLinks(urls)
      }
    },
  }

  return { dragOver: dragOver && !disabled, bind }
}

// Caja que se ilumina al arrastrar un archivo encima. Envuelve lo que quieras.
export function DropZone({
  children,
  className = '',
  label = 'Suelta aquí para subir',
  ...options
}: FileDropOptions & {
  children: React.ReactNode
  className?: string
  label?: string // cartel que sale mientras se arrastra
}) {
  const { dragOver, bind } = useFileDrop(options)
  return (
    <div {...bind} className={`relative ${className}`}>
      {children}
      {dragOver && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center gap-2 rounded-[inherit] border-2 border-dashed border-[var(--gold)] bg-background/80 text-sm font-semibold text-foreground"
        >
          <UploadCloud className="h-5 w-5 text-[var(--gold)]" />
          {label}
        </div>
      )}
    </div>
  )
}

// Barra de progreso fina para ponerla encima de una miniatura o en un botón mientras se sube.
export function UploadBar({ percent }: { percent: number }) {
  return (
    <span className="block h-1.5 w-full overflow-hidden rounded-full bg-black/30" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
      <span className="block h-full rounded-full bg-[var(--gold)] transition-[width]" style={{ width: `${percent}%` }} />
    </span>
  )
}
