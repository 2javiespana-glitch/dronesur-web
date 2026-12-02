'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { usePathname } from 'next/navigation'
import { SITE, type Lang } from '@/lib/content'
import { HACKATON_CONTACT, packify, translateFor, type SiteContact } from '@/lib/hackaton-copy'
import { isUalPath, splitHackaton, splitUal } from '@/lib/i18n-routes'
import { LEGAL } from '@/lib/legal'
import { isHackatonPath, type SiteId } from '@/lib/site-scope'

type Theme = 'light' | 'dark'

type SiteContextValue = {
  theme: Theme
  lang: Lang
  isUal: boolean // true en la cara /ual (la que lleva la oferta)
  site: SiteId // 'hackaton' en /hackaton (otra web, con sus propios datos); 'main' en dronesur.es y /ual
  isHackaton: boolean
  contact: SiteContact // WhatsApp, correo, Instagram y nombre de la web en la que estás
  vocab: (text: string) => string // en /hackaton, «categoría» pasa a «pack» (solo cambia el texto del admin)
  toggleTheme: () => void
  setLang: (lang: Lang) => void
  toggleLang: () => void
  t: (key: string) => string
  tl: (value: { es: string; en: string }) => string
}

const SiteContext = createContext<SiteContextValue | null>(null)

const THEME_KEY = 'dronesur-theme'

// Los datos de contacto de dronesur.es y /ual (los de siempre). Los de /hackaton están en lib/hackaton-copy.ts.
const MAIN_CONTACT: SiteContact = {
  name: SITE.name,
  whatsapp: SITE.whatsapp,
  email: LEGAL.email,
  instagram: SITE.instagram,
  instagramUrl: SITE.instagramUrl,
}
const keepText = (text: string) => text

// El idioma lo decide la dirección de la página: /en y todo lo que cuelga de /en está en inglés; el resto,
// en español. Ya no se recuerda en el navegador (antes una visita a /en hacía que la dirección en español
// se mostrara en inglés). El botón ES/EN de la cabecera es lo que lleva de una a otra.
function langFromPath(pathname: string | null): Lang {
  const path = splitUal(splitHackaton(pathname ?? '').rest).rest // /ual/en y /hackaton/en cuentan igual que /en
  return path === '/en' || path.startsWith('/en/') ? 'en' : 'es'
}

export function SiteProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const isUal = isUalPath(pathname)
  const site: SiteId = isHackatonPath(pathname) ? 'hackaton' : 'main'
  const [theme, setTheme] = useState<Theme>('dark')
  const [lang, setLangState] = useState<Lang>(() => langFromPath(pathname))

  useEffect(() => {
    setTheme((localStorage.getItem(THEME_KEY) as Theme) || 'dark')
  }, [])

  // Cada vez que se cambia de página, el idioma vuelve al que corresponde a su dirección.
  useEffect(() => {
    const next = langFromPath(pathname)
    setLangState(next)
    document.documentElement.setAttribute('lang', next)
  }, [pathname])

  const applyTheme = useCallback((next: Theme) => {
    const el = document.documentElement
    el.classList.remove('light', 'dark')
    el.classList.add(next)
    localStorage.setItem(THEME_KEY, next)
  }, [])

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark'
      applyTheme(next)
      return next
    })
  }, [applyTheme])

  // Solo cambia el texto de la página actual (para las páginas que no tienen versión en el otro idioma,
  // como las legales). No se guarda: al cambiar de página vuelve al idioma de su dirección.
  const setLang = useCallback((next: Lang) => {
    setLangState(next)
    document.documentElement.setAttribute('lang', next)
  }, [])

  const toggleLang = useCallback(() => {
    setLang(lang === 'es' ? 'en' : 'es')
  }, [lang, setLang])

  const t = useCallback((key: string) => translateFor(site, key, lang), [site, lang])
  const tl = useCallback(
    (value: { es: string; en: string }) => value[lang],
    [lang],
  )

  return (
    <SiteContext.Provider
      value={{
        theme,
        lang,
        isUal,
        site,
        isHackaton: site === 'hackaton',
        contact: site === 'hackaton' ? HACKATON_CONTACT : MAIN_CONTACT,
        vocab: site === 'hackaton' ? packify : keepText,
        toggleTheme,
        setLang,
        toggleLang,
        t,
        tl,
      }}
    >
      {children}
    </SiteContext.Provider>
  )
}

// Fuerza el idioma de una zona de la web. Se usa en las páginas /en: el texto se genera ya en inglés
// en el servidor (así Google ve inglés).
export function LangOverride({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  const parent = useSite()
  const { setLang: setParentLang } = parent

  useEffect(() => {
    setParentLang(lang)
  }, [lang, setParentLang])

  const value = useMemo<SiteContextValue>(
    () => ({
      ...parent,
      lang,
      t: (key: string) => translateFor(parent.site, key, lang),
      tl: (v: { es: string; en: string }) => v[lang],
    }),
    [parent, lang],
  )

  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>
}

export function useSite() {
  const ctx = useContext(SiteContext)
  if (!ctx) throw new Error('useSite must be used within SiteProvider')
  return ctx
}
