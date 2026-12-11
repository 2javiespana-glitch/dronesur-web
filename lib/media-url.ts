// Ayudantes para las URLs de fotos, vídeos, panorámicas 360°, modelos 3D y enlaces incrustados.

// ---------- Vídeos ----------
// Ancho máximo del vídeo en móvil. La caja del móvil mide unos 390 px; en pantallas 3x son
// ~1170 px reales, así que 1280 se ve igual de nítido y descarga mucho menos.
export const MOBILE_VIDEO_WIDTH = 1280

// Los iPhone graban en HEVC (H.265), un formato que muchos portátiles con Windows no pueden
// reproducir en Chrome o Edge: el vídeo sale en negro. Para evitarlo, pedimos a Cloudinary que
// sirva una copia en H.264 (MP4), que lee cualquier navegador.
// (En el plan gratuito solo convierte vídeos de hasta 40 MB.)
//
// maxWidth (opcional): limita el ANCHO del vídeo en píxeles. Sin recortar nada: solo reduce el
// tamaño manteniendo la proporción (un vídeo más pequeño que ese ancho no se toca).
// Si se indica, se usa también una calidad más cuidada (q_auto:good) para que los bordes con
// mucho contraste no se vean con bloques ni bandas. Sin maxWidth todo funciona como siempre.
export function playableVideoUrl(url: string, maxWidth?: number): string {
  if (!url.includes('res.cloudinary.com/') || !url.includes('/video/upload/')) return url
  if (/\/video\/upload\/[^/]*vc_/.test(url)) return url // ya trae su propia transformación
  const transformation = maxWidth ? `vc_h264,c_limit,w_${maxWidth},q_auto:good` : 'vc_h264,q_auto'
  return url
    .replace('/video/upload/', `/video/upload/${transformation}/`)
    .replace(/\.[a-z0-9]+(\?.*)?$/i, '.mp4')
}

// Imagen de portada de un vídeo: su primer fotograma, como JPG ligero (lo genera Cloudinary; no es una conversión de
// vídeo, así que funciona también con vídeos pesados). Sirve para que, mientras el vídeo carga, o si el navegador no
// le deja arrancar solo (iPhone con el modo de bajo consumo, por ejemplo), se vea una imagen y no un cuadro vacío.
// Devuelve undefined si el vídeo no es de Cloudinary o ya trae su propia transformación.
export function videoPosterUrl(url: string, width = MOBILE_VIDEO_WIDTH): string | undefined {
  const m = url.match(/^(.*\/video\/upload\/)(.+)$/)
  if (!url.includes('res.cloudinary.com/') || !m) return undefined
  const rest = m[2]
  const first = rest.split('/')[0]
  if (rest.includes('/') && !/^v\d+$/.test(first)) return undefined // ya trae su propia transformación
  return `${m[1]}so_0,c_limit,w_${width},q_auto/${rest}`.replace(/\.[a-z0-9]+(\?.*)?$/i, '.jpg')
}

// Ancho máximo de los vídeos de las carpetas (álbumes). 1920 = Full HD: se ve nítido en cualquier pantalla
// y pesa 3-4 veces menos que un 4K servido tal cual. Sube a 2560 si quieres más detalle (tardará más).
export const ALBUM_VIDEO_WIDTH = 1920

// Vídeos de las carpetas (álbumes) de cada categoría: Full HD con buena calidad (q_auto:good).
// Antes se servía el original sin reducir (q_auto:best, 4K), y Cloudinary tenía que recodificarlo entero la
// primera vez que alguien lo pedía: por eso tardaba tanto. Sigue pidiendo la copia H.264 para que se vea
// también en Windows (ver arriba). Si Cloudinary no puede preparar esa copia, la página usa el original
// (ver category-detail.tsx).
export function albumVideoUrl(url: string): string {
  if (!url.includes('res.cloudinary.com/') || !url.includes('/video/upload/')) return url
  if (/\/video\/upload\/[^/]*vc_/.test(url)) return url // ya trae su propia transformación
  return url
    .replace('/video/upload/', `/video/upload/vc_h264,c_limit,w_${ALBUM_VIDEO_WIDTH},q_auto:good/`)
    .replace(/\.[a-z0-9]+(\?.*)?$/i, '.mp4')
}

// Miniatura de un vídeo (primer fotograma reducido). Sin reducir, Cloudinary devuelve un JPG del tamaño del vídeo (4K).
export function videoThumbUrl(url: string, width = 400): string | null {
  const m = url.match(/^(.*\/video\/upload\/)(.+)$/)
  if (!url.includes('res.cloudinary.com/') || !m) return null
  const rest = m[2]
  if (rest.includes('/') && !/^v\d+$/.test(rest.split('/')[0])) return null // ya trae su propia transformación
  return `${m[1]}so_0,c_fill,w_${width},h_${Math.round((width * 9) / 16)},q_auto,f_auto/${rest}`.replace(/\.[a-z0-9]+(\?.*)?$/i, '.jpg')
}

// Foto normal reducida y optimizada (formato moderno automático: WebP/AVIF). Una foto de dron original pesa 5-20 MB.
export function photoUrl(url: string, width = 1600): string {
  if (!url.includes('res.cloudinary.com/') || !url.includes('/image/upload/')) return url
  if (/\/image\/upload\/[a-z]+_/.test(url)) return url
  return url.replace('/image/upload/', `/image/upload/c_limit,w_${width},q_auto,f_auto/`)
}

// ---------- Fotos 360° ----------
// Limita el ancho a 5000 px y optimiza el peso: carga más rápido y funciona en móviles
// antiguos (que no aguantan texturas gigantes).
export function panoramaUrl(url: string): string {
  if (!url.includes('res.cloudinary.com/') || !url.includes('/image/upload/')) return url
  if (/\/image\/upload\/[a-z]+_/.test(url)) return url
  return url.replace('/image/upload/', '/image/upload/c_limit,w_5000,q_auto/')
}

// Miniatura pequeña de una foto de Cloudinary (para las tiras de miniaturas).
export function thumbUrl(url: string): string {
  if (!url.includes('res.cloudinary.com/') || !url.includes('/image/upload/')) return url
  if (/\/image\/upload\/[a-z]+_/.test(url)) return url
  return url.replace('/image/upload/', '/image/upload/c_fill,w_400,h_225,q_auto,f_auto/')
}

// ---------- Enlaces incrustados ----------
// Solo se admiten estos servicios. Evita que alguien meta una web cualquiera en tu página.
export const EMBED_HOSTS = ['sketchfab.com', 'www.sketchfab.com', 'kuula.co', 'www.kuula.co', 'my.matterport.com']

export function isAllowedEmbed(url: string): boolean {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && EMBED_HOSTS.includes(u.hostname)
  } catch {
    return false
  }
}

export function embedProvider(url: string): string {
  try {
    const host = new URL(url).hostname
    if (host.endsWith('sketchfab.com')) return 'Sketchfab'
    if (host.endsWith('kuula.co')) return 'Kuula'
    if (host.endsWith('matterport.com')) return 'Matterport'
  } catch {}
  return 'un servicio externo'
}

// Si pegas la dirección normal de un modelo de Sketchfab, la convierte en la de incrustar.
export function toEmbedUrl(url: string): string {
  try {
    const u = new URL(url)
    if (u.hostname.endsWith('sketchfab.com')) {
      if (u.pathname.endsWith('/embed')) return url
      const m = u.pathname.match(/([0-9a-f]{32})/i)
      if (m) return `https://sketchfab.com/models/${m[1]}/embed`
    }
  } catch {}
  return url
}
