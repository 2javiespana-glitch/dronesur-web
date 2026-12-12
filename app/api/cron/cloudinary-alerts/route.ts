import { NextResponse } from 'next/server'
import { configuredAccounts } from '@/lib/cloudinary'
import { credentialsFor } from '@/lib/cloudinary-cleanup'
import { alertText, decide } from '@/lib/cloudinary-alerts'
import { parseCloudinaryUsage } from '@/lib/cloudinary-usage'
import { readJSON, writeJSON } from '@/lib/kv'
import { notifyTelegram } from '@/lib/telegram'

// Tarea programada (ver "crons" en vercel.json): revisa los créditos de TODAS las cuentas de Cloudinary de
// lib/cloudinary.ts (también las que añadas en el futuro) y, si alguna llega al 75 %, al 90 % o al 100 %, te avisa
// por el mismo bot de Telegram de las reseñas. Avisa UNA vez por nivel: no se repite cada día mientras siga igual;
// vuelve a avisar si baja (mes nuevo de créditos) y vuelve a subir.
//
// Si una cuenta NO se puede vigilar (faltan sus claves en Vercel, o Cloudinary no las acepta), también te lo
// dice por Telegram (una vez), para que no pienses que está vigilada cuando no lo está.
//
// Necesita en Vercel: CRON_SECRET (una contraseña inventada por ti; Vercel la manda sola al lanzar la tarea),
// las claves de Cloudinary de cada cuenta (CLOUDINARY_API_KEY / _SECRET; _2, _3, _4, _5... para las demás)
// y el bot de Telegram (TELEGRAM_BOT_TOKEN y TELEGRAM_CHAT_ID).

export const dynamic = 'force-dynamic'

const STATE_KEY = 'dronesur:cloudinary-alerts'
type State = {
  levels: Record<string, number> // cloud name → último nivel avisado (0, 75, 90 o 100)
  unmonitored: Record<string, 'no_keys' | 'bad_keys'> // cuentas que no se pueden vigilar y ya te lo dije
}

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const stored = await readJSON<Partial<State>>(STATE_KEY, {})
  const state: State = { levels: stored.levels ?? {}, unmonitored: stored.unmonitored ?? {} }
  const next: State = { levels: { ...state.levels }, unmonitored: { ...state.unmonitored } }
  const report: Record<string, string> = {}

  // Avisa de que una cuenta no se puede vigilar (una sola vez por motivo).
  async function warnUnmonitored(name: string, index: number, label: string | undefined, reason: 'no_keys' | 'bad_keys') {
    if (state.unmonitored[name] === reason) return
    const n = index + 1
    const who = `Cloudinary ${n}${label ? ` («${label}»)` : ''}`
    const suffix = index === 0 ? '' : `_${n}`
    const text =
      reason === 'no_keys'
        ? `⚠️ ${who} NO está vigilada: faltan sus claves en Vercel (CLOUDINARY_API_KEY${suffix} y CLOUDINARY_API_SECRET${suffix}). ` +
          'Añádelas para que te avise al 75%, 90% y 100% de sus créditos.'
        : `⚠️ ${who} NO está vigilada: Cloudinary no acepta sus claves. Revisa CLOUDINARY_API_KEY${suffix} y CLOUDINARY_API_SECRET${suffix} en Vercel.`
    if (await notifyTelegram(text)) next.unmonitored[name] = reason
  }

  for (const { account, index } of configuredAccounts()) {
    const name = account.cloudName
    const creds = credentialsFor(index)
    if (!creds) {
      report[name] = 'sin claves'
      await warnUnmonitored(name, index, account.label, 'no_keys')
      continue
    }
    try {
      const auth = Buffer.from(`${creds.apiKey}:${creds.apiSecret}`).toString('base64')
      const res = await fetch(`https://api.cloudinary.com/v1_1/${name}/usage`, {
        headers: { Authorization: `Basic ${auth}` },
        cache: 'no-store',
        signal: AbortSignal.timeout(8_000),
      })
      if (res.status === 401 || res.status === 403) {
        report[name] = `claves rechazadas (${res.status})`
        await warnUnmonitored(name, index, account.label, 'bad_keys')
        continue
      }
      if (!res.ok) {
        report[name] = `error ${res.status}` // fallo puntual de Cloudinary: se reintenta mañana, sin molestar
        continue
      }
      const { percent, plan } = parseCloudinaryUsage(await res.json().catch(() => null))
      if (percent === null) {
        report[name] = 'sin porcentaje'
        continue
      }
      delete next.unmonitored[name] // ya se puede vigilar

      const result = decide(state.levels[name] ?? 0, percent)
      report[name] = `${percent}%`
      if (result.notify) {
        const sent = await notifyTelegram(
          alertText({ number: index + 1, label: account.label, percent, level: result.level, plan }),
        )
        // Solo se anota como avisado si Telegram lo recibió; si falló, se reintenta en la próxima revisión.
        next.levels[name] = sent ? result.save : (state.levels[name] ?? 0)
      } else {
        next.levels[name] = result.save
      }
    } catch {
      report[name] = 'error de conexión'
    }
  }

  if (JSON.stringify(next) !== JSON.stringify(stored)) await writeJSON(STATE_KEY, next)
  return NextResponse.json({ ok: true, report })
}
