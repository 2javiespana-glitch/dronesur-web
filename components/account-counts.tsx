'use client'

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { RefreshCw } from 'lucide-react'
import { accountNumberFromUrl, configuredAccounts } from '@/lib/cloudinary'
import type { AccountUsage } from '@/lib/cloudinary-usage'
import type { AccountFiles } from '@/app/api/cloudinary-files/route'

// Cuántos archivos usa la web en cada cuenta de Cloudinary. El cuadro <AccountCounts> los pide al servidor y
// los comparte con los selectores «Subir a», para ver los vídeos de cada cuenta justo antes de elegir.
let current: AccountFiles[] | null = null
const listeners = new Set<() => void>()
function publish(next: AccountFiles[]) {
  current = next
  listeners.forEach((fn) => fn())
}
function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export function useAccountFiles(): AccountFiles[] | null {
  return useSyncExternalStore(subscribe, () => current, () => null)
}

// « · 3 vídeos», para añadirlo al nombre de una cuenta en un desplegable.
export function videosLabel(files: AccountFiles[] | null, number: number): string {
  const found = files?.find((f) => f.number === number)
  return found ? ` · ${found.videos} ${found.videos === 1 ? 'vídeo' : 'vídeos'}` : ''
}

// Etiqueta «Cuenta 2» de un archivo ya subido. No sale nada si el archivo no está en tus cuentas.
export function AccountBadge({ url, className = '' }: { url: string; className?: string }) {
  const number = accountNumberFromUrl(url)
  if (!number) return null
  return (
    <span className={`whitespace-nowrap rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white ${className}`}>
      Cuenta {number}
    </span>
  )
}

function size(bytes: number | undefined): string {
  if (bytes === undefined) return '—'
  const mb = bytes / (1024 * 1024)
  return mb >= 1024 ? `${(mb / 1024).toFixed(2)} GB` : `${Math.round(mb)} MB`
}

export function AccountCounts({ password }: { password: string }) {
  const files = useAccountFiles()
  const [usage, setUsage] = useState<AccountUsage[]>([])
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const get = async (url: string) => {
      const res = await fetch(url, { cache: 'no-store', headers: { 'x-admin-password': password } })
      if (!res.ok) throw new Error()
      return res.json()
    }
    // Los dos datos van por separado: si fallan los créditos, el recuento se ve igual.
    await Promise.all([
      get('/api/cloudinary-files')
        .then((json) => {
          publish(json.accounts)
          setError('')
        })
        .catch(() => setError('No se pudo contar los archivos. Pulsa «Actualizar».')),
      get('/api/cloudinary-usage')
        .then((json) => setUsage(json.accounts))
        .catch(() => {}),
    ])
  }, [password])

  useEffect(() => {
    void load()
    const timer = window.setInterval(() => {
      if (!document.hidden) void load()
    }, 20_000)
    return () => window.clearInterval(timer)
  }, [load])

  const fewest = files && files.length > 1 ? Math.min(...files.map((f) => f.videos)) : null

  return (
    <div className="mt-4 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold">Archivos por cuenta de Cloudinary</h2>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground transition hover:text-foreground"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Actualizar
        </button>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-xs tabular-nums">
          <thead className="text-muted-foreground">
            <tr>
              <th className="py-1 pr-3 font-medium">Cuenta</th>
              <th className="py-1 pr-3 font-medium">Vídeos</th>
              <th className="py-1 pr-3 font-medium">Fotos</th>
              <th className="py-1 pr-3 font-medium">Otros</th>
              <th className="py-1 pr-3 font-medium">Ocupado</th>
              <th className="py-1 font-medium">Créditos</th>
            </tr>
          </thead>
          <tbody>
            {configuredAccounts().map(({ account, index }) => {
              const f = files?.find((x) => x.number === index + 1)
              const u = usage.find((x) => x.number === index + 1)
              return (
                <tr key={account.cloudName} className="border-t border-border">
                  <td className="py-1.5 pr-3">
                    <span className="font-semibold">{index + 1}</span>
                    {account.label && <span className="text-muted-foreground"> · {account.label}</span>}
                  </td>
                  <td className="py-1.5 pr-3 font-semibold">
                    {f ? f.videos : '…'}
                    {f && f.videos === fewest && (
                      <span className="ml-1.5 whitespace-nowrap rounded-full bg-[var(--gold)]/20 px-1.5 py-0.5 text-[10px]">
                        menos vídeos
                      </span>
                    )}
                  </td>
                  <td className="py-1.5 pr-3">{f ? f.photos : '…'}</td>
                  <td className="py-1.5 pr-3">{f ? f.others : '…'}</td>
                  <td className="py-1.5 pr-3">{size(u?.storageBytes)}</td>
                  <td className="py-1.5">{typeof u?.percent === 'number' ? `${u.percent}%` : '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
      <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
        Vídeos, fotos y otros (música y modelos 3D) son los que usa la web ahora. «Ocupado» y «Créditos» los da
        Cloudinary para toda la cuenta y pueden ir con retraso.
      </p>
    </div>
  )
}
