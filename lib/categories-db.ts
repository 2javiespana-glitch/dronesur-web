import { CATEGORIES as SEED_CATEGORIES, type Category } from '@/lib/content'
import { HACKATON_PACKS } from '@/lib/hackaton-copy'
import { readJSON, readJSONPublic } from '@/lib/kv'
import { skey, type SiteId } from '@/lib/site-scope'

// Las categorías de servicio se crean y ocultan desde el admin y se guardan en la base de
// datos. Mientras no se haya guardado nada, se usan las 5 de siempre (lib/content.ts).
// Lo usan /api/categories, /api/media, /api/albums y la página /servicios/[slug].
//
// /hackaton tiene las suyas (se llaman «packs»): se guardan aparte y, mientras no hayas guardado nada, empieza con
// los packs de ejemplo de lib/hackaton-copy.ts. Nunca se mezclan con las de dronesur.es.

export const CATEGORIES_KEY = 'dronesur:categories'

// Las que se usan mientras no se ha guardado nada.
export function seedCategories(site: SiteId = 'main'): Category[] {
  return site === 'hackaton' ? HACKATON_PACKS : SEED_CATEGORIES
}

export async function readCategories(site: SiteId = 'main'): Promise<Category[]> {
  const saved = await readJSON<Category[] | null>(skey(site, CATEGORIES_KEY), null)
  return Array.isArray(saved) ? saved : seedCategories(site)
}

// Igual que readCategories, pero para las páginas públicas: lectura rápida con copia de hasta 60 s
// (se renueva al instante cuando guardas cambios desde el admin).
export async function readCategoriesPublic(site: SiteId = 'main'): Promise<Category[]> {
  const saved = await readJSONPublic<Category[] | null>(skey(site, CATEGORIES_KEY), null)
  return Array.isArray(saved) ? saved : seedCategories(site)
}

export async function categorySlugs(site: SiteId = 'main'): Promise<string[]> {
  return (await readCategories(site)).map((c) => c.slug)
}
