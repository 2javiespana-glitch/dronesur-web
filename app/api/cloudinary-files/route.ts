import { NextResponse } from 'next/server'
import { requireAdmin, serverError } from '@/lib/api'
import { configuredAccounts } from '@/lib/cloudinary'
import { KEYS_WITH_FILES, parseCloudinaryUrl } from '@/lib/cloudinary-cleanup'
import { redis } from '@/lib/kv'

// Cuenta los archivos que usa la web en cada cuenta de Cloudinary (carruseles, categorías, portadas, textos,
// música y enlaces). Un mismo archivo puesto en dos sitios cuenta una vez. Solo con la contraseña de admin.

export const dynamic = 'force-dynamic'

export type AccountFiles = { number: number; videos: number; photos: number; others: number }

export async function GET(req: Request) {
  const denied = await requireAdmin(req)
  if (denied) return denied
  try {
    const accounts: AccountFiles[] = configuredAccounts().map((a) => ({
      number: a.index + 1,
      videos: 0,
      photos: 0,
      others: 0,
    }))
    const seen = new Set<string>()
    for (const key of KEYS_WITH_FILES) {
      const raw = await redis(['GET', key])
      if (typeof raw !== 'string') continue
      for (const [url] of raw.matchAll(/https:\/\/res\.cloudinary\.com\/[^"\s\\]+/g)) {
        const asset = parseCloudinaryUrl(url)
        if (!asset) continue
        const id = `${asset.cloudName}:${asset.resourceType}:${asset.publicId}`
        const account = accounts.find((a) => a.number === asset.accountIndex + 1)
        if (!account || seen.has(id)) continue
        seen.add(id)
        // Cloudinary guarda el audio como «video»: se distingue por la extensión.
        if (asset.resourceType === 'raw' || /\.(mp3|wav|m4a|aac|ogg|flac)(\?|$)/i.test(url)) account.others++
        else if (asset.resourceType === 'video') account.videos++
        else account.photos++
      }
    }
    return NextResponse.json({ accounts }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (e) {
    return serverError(e)
  }
}
