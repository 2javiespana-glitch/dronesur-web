'use client'

import { useEffect, useState } from 'react'

// ¿La imagen tiene el fondo transparente (un PNG/WebP recortado, sin fondo)?
// Se mira en el navegador con una versión diminuta de la foto: si el borde (o una buena parte) es transparente, sí.
// Devuelve:  true = sin fondo · false = con fondo (foto normal) · null = todavía no se sabe.
// Si algo falla (otra web que no permite leer la imagen, sin conexión...), se queda en false: se ve como siempre.

const cache = new Map<string, boolean>()

// Una versión pequeña y en PNG (el PNG conserva la transparencia) para no descargar la foto grande otra vez.
function probeUrl(url: string): string {
  if (url.includes('res.cloudinary.com/') && url.includes('/image/upload/') && !/\/image\/upload\/[a-z]+_/.test(url)) {
    return url.replace('/image/upload/', '/image/upload/c_limit,w_96,f_png/')
  }
  return url
}

function detect(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new window.Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const S = 64
        const canvas = document.createElement('canvas')
        canvas.width = S
        canvas.height = S
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        if (!ctx) return resolve(false)
        ctx.drawImage(img, 0, 0, S, S)
        const { data } = ctx.getImageData(0, 0, S, S)
        let ring = 0
        let ringClear = 0
        let clear = 0
        for (let y = 0; y < S; y++) {
          for (let x = 0; x < S; x++) {
            const transparent = data[(y * S + x) * 4 + 3] < 128
            if (transparent) clear++
            if (x < 3 || y < 3 || x >= S - 3 || y >= S - 3) {
              ring++
              if (transparent) ringClear++
            }
          }
        }
        // Sin fondo si la mayor parte del borde es transparente, o si hay mucha superficie transparente.
        resolve(ringClear / ring > 0.5 || clear / (S * S) > 0.2)
      } catch {
        resolve(false) // imagen de otra web que no deja leer los píxeles
      }
    }
    img.onerror = () => resolve(false)
    img.src = probeUrl(url)
  })
}

export function useHasTransparency(url: string | undefined | null): boolean | null {
  const [result, setResult] = useState<boolean | null>(() => (url ? (cache.get(url) ?? null) : false))

  useEffect(() => {
    if (!url) {
      setResult(false)
      return
    }
    const known = cache.get(url)
    if (known !== undefined) {
      setResult(known)
      return
    }
    let alive = true
    setResult(null)
    detect(url).then((value) => {
      cache.set(url, value)
      if (alive) setResult(value)
    })
    return () => {
      alive = false
    }
  }, [url])

  return result
}
