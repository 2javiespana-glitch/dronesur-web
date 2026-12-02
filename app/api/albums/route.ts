import { NextResponse } from 'next/server'
import { readJSON, updateJSON } from '@/lib/kv'
import { categorySlugs } from '@/lib/categories-db'
import { fail, serverError, requireAdmin } from '@/lib/api'
import { scheduleCloudinaryRelease } from '@/lib/cloudinary-cleanup'
import { siteOfRequest, skey } from '@/lib/site-scope'

// Álbumes = "carpetas" dentro de una categoría (ej. dentro de "Eventos": la boda de
// García-Pérez, la comunión de Pedro...). Cada foto/vídeo se puede asociar a un álbum
// usando su "id" (ver app/api/media/route.ts, campo albumId).
//
// - GET    -> devuelve todos los álbumes (público, los usan las subpáginas de categoría)
// - POST   -> { action: 'add', album: { category, title } }  crea un álbum (solo admin)
// - DELETE -> { id }  borra un álbum Y todas las fotos/vídeos que tuviera dentro (solo admin)

export const dynamic = 'force-dynamic'
// Un álbum grande tiene varios archivos que borrar también de Cloudinary: se deja margen.
export const maxDuration = 60

const ALBUMS_KEY = 'dronesur:albums'
const MEDIA_KEY = 'dronesur:media'

type Album = {
  id: string
  category: string
  title: string
  createdAt: number
}

type MediaItem = { id: string; albumId?: string; [k: string]: unknown }

export async function GET(req: Request) {
  const site = siteOfRequest(req)
  try {
    const albums = await readJSON<Album[]>(skey(site, ALBUMS_KEY), [])
    return NextResponse.json(albums, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json([])
  }
}

export async function POST(req: Request) {
  const site = siteOfRequest(req)
  const denied = await requireAdmin(req)
  if (denied) return denied

  let body: { action?: string; album?: Partial<Album> }
  try {
    body = await req.json()
  } catch {
    return fail('Petición no válida', 400)
  }

  if (body.action !== 'add') return fail('Acción no válida', 400)

  const album = body.album
  const title = String(album?.title ?? '').trim()
  if (!title) return fail('Ponle un nombre al álbum.', 400)

  try {
    // Vale cualquier categoría de servicio que exista (incluidas las creadas desde el admin).
    const slugs = await categorySlugs(site)
    if (!album?.category || !slugs.includes(album.category)) {
      return fail('Categoría no válida', 400)
    }
    const newAlbum: Album = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      category: album.category,
      title: title.slice(0, 120),
      createdAt: Date.now(),
    }
    const updated = await updateJSON<Album[]>(skey(site, ALBUMS_KEY), [], (albums) => [...albums, newAlbum])
    return NextResponse.json({ albums: updated })
  } catch (e) {
    return serverError(e)
  }
}

export async function DELETE(req: Request) {
  const site = siteOfRequest(req)
  const denied = await requireAdmin(req)
  if (denied) return denied
  try {
    const { id } = await req.json()

    let removedUrls: string[] = []
    const updatedAlbums = await updateJSON<Album[]>(skey(site, ALBUMS_KEY), [], async (albums) => {
      // Al borrar un álbum, se borran también las fotos/vídeos que tuviera dentro,
      // para no dejar archivos "huérfanos" sin carpeta.
      await updateJSON<MediaItem[]>(skey(site, MEDIA_KEY), [], (media) => {
        removedUrls = media.filter((m) => m.albumId === id).map((m) => (typeof m.url === 'string' ? m.url : ''))
        return media.filter((m) => m.albumId !== id)
      })
      return albums.filter((a) => a.id !== id)
    })
    // Ya quitado de la web: se borra también de Cloudinary (lo que nada más use).
    scheduleCloudinaryRelease(removedUrls)

    return NextResponse.json({ albums: updatedAlbums })
  } catch (e) {
    return serverError(e)
  }
}
