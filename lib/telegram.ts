// Aviso por Telegram (por ejemplo, cuando llega una reseña nueva pendiente de aprobar).
// Necesita las variables TELEGRAM_BOT_TOKEN y TELEGRAM_CHAT_ID en Vercel.
// Si faltan o Telegram falla, no pasa nada: nunca debe impedir guardar lo que se estaba haciendo.
export async function notifyTelegram(text: string): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN
  const chatId = process.env.TELEGRAM_CHAT_ID
  if (!token || !chatId) return false

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // Sin vista previa del enlace: así el aviso queda corto y limpio (si no, el enlace de WhatsApp saca una tarjeta grande).
      body: JSON.stringify({ chat_id: chatId, text, link_preview_options: { is_disabled: true } }),
      signal: AbortSignal.timeout(4000),
    })
    return res.ok
  } catch {
    // Se ignora a propósito.
    return false
  }
}
