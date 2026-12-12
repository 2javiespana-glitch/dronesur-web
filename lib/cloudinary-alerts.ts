// Avisos por Telegram cuando una cuenta de Cloudinary llega al 75 %, al 90 % o al 100 % de sus créditos del mes.
// Los lanza la tarea programada app/api/cron/cloudinary-alerts/route.ts (ver vercel.json).

// Umbrales de aviso, de menor a mayor.
export const ALERT_LEVELS = [75, 90, 100] as const

// Nivel alcanzado: 0 (por debajo del primer umbral), 75, 90 o 100.
export function levelFor(percent: number): number {
  let level = 0
  for (const l of ALERT_LEVELS) if (percent >= l) level = l
  return level
}

// Decide qué hacer con una cuenta, sabiendo hasta qué nivel se avisó ya:
//   · notify → hay que avisar de `level` (solo si SUBE de nivel: no se repite el mismo aviso cada día).
//   · save   → el nivel que hay que guardar. Si baja (empezó un mes nuevo de créditos, o liberaste espacio), se
//              guarda el nivel más bajo en silencio, para volver a avisar cuando suba otra vez.
export function decide(previous: number, percent: number): { notify: boolean; level: number; save: number } {
  const level = levelFor(percent)
  return { notify: level > previous, level, save: level }
}

// Texto del aviso de cada nivel.
export function alertText(opts: { number: number; label?: string; percent: number; level: number; plan?: string }): string {
  const { number, label, percent, level, plan } = opts
  const who = `Cloudinary ${number}${label ? ` («${label}»)` : ''}`
  const planText = plan ? ` (plan ${plan})` : ''
  if (level >= 100) {
    return (
      `🔴 ${who}: has llegado al ${percent}% de los créditos de este mes${planText}.\n` +
      'Cloudinary puede empezar a limitar o bloquear los vídeos y fotos de esta cuenta hasta que cambie el mes o amplíes el plan. ' +
      'Actúa ya: sube de plan, pasa archivos a otra cuenta o espera a que se renueven los créditos.'
    )
  }
  if (level >= 90) {
    return (
      `🚨 ${who}: ya has usado el ${percent}% de los créditos de este mes${planText}.\n` +
      'Queda muy poco margen: si hay muchas visitas, los vídeos y fotos de esta cuenta pueden dejar de verse. ' +
      'Conviene actuar ya (subir de plan, pasar archivos a otra cuenta o comprimir vídeos).\n\nTe avisaré otra vez si llega al 100%.'
    )
  }
  return (
    `⚠️ ${who}: ya has usado el ${percent}% de los créditos de este mes${planText}.\n` +
    'Aún hay margen, pero es buen momento para preparar un cambio por si aumentan las visitas.\n\nTe avisaré otra vez al llegar al 90% y al 100%.'
  )
}
