'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Menu, Moon, Sun, X } from 'lucide-react'
import { useSite } from '@/components/site-provider'
import { useA11y } from '@/components/accessibility-provider'
import { InstagramIcon } from '@/components/icons'
import { SITE, type Lang } from '@/lib/content'
import { alternatePath } from '@/lib/i18n-routes'
import { useLocalePath } from '@/components/use-locale-path'
import { usePromoExpired } from '@/components/use-promo-expired'

// Se pone a true al cambiar de idioma y se apaga cuando la página nueva ya está en pantalla.
// Es una variable de módulo (no un estado) porque al ir de / a /en la cabecera se vuelve a crear.
let pendingScrollTop = false

// Claves de /api/settings que controlan secciones con enlace en el menú.
type SectionKey = 'promo' | 'guarantee' | 'reviews' | 'legal' | 'about'
type VisibilitySettings = Partial<Record<SectionKey, boolean>> & { promoEndsAt?: number | null }

// `section` es la clave del panel de admin que controla ese enlace.
// Sin `section`, el enlace se muestra siempre (Inicio, Servicios, Contacto).
// El orden es el mismo en que aparecen las secciones al bajar por la portada.
const LINKS: { key: string; href: string; section?: SectionKey }[] = [
  { key: 'nav.home', href: '/#top' },
  { key: 'nav.promos', href: '/#promociones', section: 'promo' },
  { key: 'nav.services', href: '/#servicios' },
  { key: 'nav.about', href: '/#sobre', section: 'about' },
  { key: 'nav.legal', href: '/#garantia-legal', section: 'legal' },
  { key: 'nav.reviews', href: '/#resenas', section: 'reviews' },
  { key: 'nav.contact', href: '/#contacto' },
]

// `sections`: qué secciones están visibles. La portada ya las tiene y se las pasa; en el resto de
// páginas la cabecera las pide a /api/public-sections (una respuesta pequeña que se guarda 1 minuto).
export function SiteHeader({ sections }: { sections?: VisibilitySettings } = {}) {
  const { theme, toggleTheme, lang, setLang, t, isUal } = useSite()
  const localePath = useLocalePath()
  const pathname = usePathname()
  const router = useRouter()

  // Cambiar de idioma: si la página tiene versión en el otro idioma, se va a ella (cada idioma tiene su
  // propia dirección, /en/...) y el idioma lo marca esa dirección; si no (por ejemplo, las páginas
  // legales), solo cambia el texto de la cabecera.
  const switchLang = (next: Lang) => {
    if (next === lang) return
    const target = alternatePath(pathname, next)
    if (target && target !== pathname) {
      // La traducción siempre empieza arriba, en el hero (antes dejaba la página en otro punto, a veces al final).
      // scroll:false evita el desplazamiento automático de Next; lo hacemos nosotros, sin animación.
      pendingScrollTop = true
      router.push(target, { scroll: false })
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    } else setLang(next)
  }

  // Cuando llega la página en el otro idioma, se asegura de que se vea desde el principio.
  useEffect(() => {
    if (!pendingScrollTop) return
    pendingScrollTop = false
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    const id = window.setTimeout(() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' }), 150)
    return () => window.clearTimeout(id)
  }, [pathname])
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [settings, setSettings] = useState<VisibilitySettings>(sections ?? {})
  const { reduceMotion } = useA11y()
  const progressRef = useRef<HTMLDivElement>(null)
  const [activeId, setActiveId] = useState('') // sección que se está viendo (la del enlace del menú que se ilumina)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Lee qué secciones están visibles (lo mismo que usa la página principal).
  useEffect(() => {
    if (sections) return
    let cancelled = false
    fetch(`/api/public-sections?face=${isUal ? 'ual' : 'main'}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data) setSettings(data)
      })
      .catch(() => {
        // Si falla, se dejan todos los enlaces visibles.
      })
    return () => {
      cancelled = true
    }
  }, [sections, isUal])

  // Un enlace se oculta solo si su sección está explícitamente en false. El de «Promociones» solo sale si la oferta
  // está visible en esta cara (la que elijas en el admin).
  const promoGone = usePromoExpired(settings.promoEndsAt) // la oferta tiene fecha de fin y ya ha llegado
  const visibleLinks = LINKS.filter(
    (l) => (l.section !== 'promo' || (settings.promo === true && !promoGone)) && (!l.section || settings[l.section] !== false),
  )

  // Barra dorada de progreso y enlace de la sección actual.
  //  · La barra: un listener de scroll que solo lee scrollY y escribe un transform (máx. un cálculo por fotograma).
  //    La altura total de la página se mide solo cuando cambia (ResizeObserver), no en cada scroll.
  //  · La sección actual: la decide un IntersectionObserver (la que cruza el 30 % de la pantalla), sin medir
  //    nada durante el scroll.
  const idsKey = visibleLinks.map((l) => l.href.split('#')[1] ?? '').join(',')
  useEffect(() => {
    const els = idsKey
      .split(',')
      .map((id) => (id ? document.getElementById(id) : null))
      .filter((el): el is HTMLElement => !!el)
    const lastId = els.length ? els[els.length - 1].id : ''

    let max = 0
    const measure = () => {
      max = document.documentElement.scrollHeight - window.innerHeight
    }
    measure()

    let frame = 0
    const paint = () => {
      frame = 0
      const y = window.scrollY
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${max > 0 ? Math.min(1, Math.max(0, y / max)) : 0})`
      if (lastId && max > 0 && y >= max - 4) setActiveId(lastId) // al llegar al final cuenta la última sección
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(paint)
    }
    paint()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', measure)
    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    resizeObserver?.observe(document.body)

    const sectionObserver =
      els.length && typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              for (const entry of entries) if (entry.isIntersecting) setActiveId(entry.target.id)
            },
            { rootMargin: '-30% 0px -70% 0px' },
          )
        : null
    els.forEach((el) => sectionObserver?.observe(el))

    return () => {
      if (frame) cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', measure)
      resizeObserver?.disconnect()
      sectionObserver?.disconnect()
    }
  }, [idsKey, pathname])

  // Sin scroll, la cabecera tiene un fondo oscuro FIJO (en modo claro y oscuro), así que el texto
  // debe ser claro. Con scroll, el fondo sigue al tema y el texto usa los colores del tema.
  const onDark = !scrolled
  const textStrong = onDark ? 'text-white' : 'text-foreground'
  const textSoft = onDark ? 'text-white/85' : 'text-foreground/80'
  const textDim = onDark ? 'text-white/70 hover:text-white' : 'text-foreground/70 hover:text-foreground'
  const hoverBg = onDark ? 'hover:bg-white/10' : 'hover:bg-muted'
  const borderCls = onDark ? 'border-white/25' : 'border-border'

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'border-b border-border bg-background/80 backdrop-blur-xl'
          : 'border-b border-white/10 bg-[#0b0e14]/90 backdrop-blur-md'
      }`}
    >
      {!reduceMotion && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[3px]">
          <div
            ref={progressRef}
            className="h-full origin-left bg-gradient-to-r from-[var(--gold)] to-[var(--gold-soft)]"
            style={{ transform: 'scaleX(0)' }}
          />
        </div>
      )}
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6 lg:px-8">
        <Link href={localePath('/#top')} className="flex items-center gap-2.5" aria-label={lang === 'es' ? 'Dronesur inicio' : 'Dronesur home'}>
          <Image
            src="/logo-dronesur.png"
            alt="Dronesur"
            width={44}
            height={44}
            className="h-10 w-10 object-contain sm:h-11 sm:w-11"
            priority
          />
          <span className={`hidden text-lg font-bold tracking-tight min-[360px]:inline ${textStrong}`}>
            Drone<span className="text-gold">sur</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 xl:flex">
          {visibleLinks.map((l) => {
            const active = l.href.split('#')[1] === activeId
            return (
              <Link
                key={l.key}
                href={localePath(l.href)}
                aria-current={active ? 'location' : undefined}
                className={`relative whitespace-nowrap rounded-md px-2.5 py-2 text-sm font-medium transition hover:text-gold after:absolute after:inset-x-2.5 after:bottom-0.5 after:h-0.5 after:origin-left after:scale-x-0 after:rounded-full after:bg-[var(--gold)] after:transition-transform after:duration-300 ${
                  active ? 'text-gold after:scale-x-100' : textSoft
                }`}
              >
                {t(l.key)}
              </Link>
            )
          })}
        </nav>

        <div className="flex items-center gap-1.5">
          <a
            href={SITE.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Instagram @${SITE.instagram}`}
            className={`hidden rounded-full p-2 transition hover:text-gold sm:inline-flex ${textSoft} ${hoverBg}`}
          >
            <InstagramIcon className="h-5 w-5" />
          </a>

          <div className={`flex overflow-hidden rounded-full border text-xs font-semibold ${borderCls}`}>
            <button
              onClick={() => switchLang('es')}
              className={`px-2.5 py-1 transition ${
                lang === 'es'
                  ? 'bg-[var(--gold)] text-[var(--gold-foreground)]'
                  : textDim
              }`}
              aria-pressed={lang === 'es'}
            >
              ES
            </button>
            <button
              onClick={() => switchLang('en')}
              className={`px-2.5 py-1 transition ${
                lang === 'en'
                  ? 'bg-[var(--gold)] text-[var(--gold-foreground)]'
                  : textDim
              }`}
              aria-pressed={lang === 'en'}
            >
              EN
            </button>
          </div>

          <button
            onClick={toggleTheme}
            className={`rounded-full p-2 transition hover:text-gold ${textSoft} ${hoverBg}`}
            aria-label={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
          >
            {theme === 'dark' ? (
              <Sun className="h-5 w-5" />
            ) : (
              <Moon className="h-5 w-5" />
            )}
          </button>

          <button
            onClick={() => setMobileOpen((v) => !v)}
            className={`rounded-full p-2 xl:hidden ${textStrong}`}
            aria-label="Menú"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav className="max-h-[calc(100svh-4rem)] overflow-y-auto overscroll-contain border-t border-border bg-background/95 backdrop-blur-xl xl:hidden">
          <div className="flex flex-col px-4 py-3">
            {visibleLinks.map((l) => {
              const active = l.href.split('#')[1] === activeId
              return (
                <Link
                  key={l.key}
                  href={localePath(l.href)}
                  onClick={() => setMobileOpen(false)}
                  aria-current={active ? 'location' : undefined}
                  className={`rounded-md px-3 py-3 text-sm font-medium transition hover:bg-muted hover:text-gold ${
                    active ? 'bg-muted/60 text-gold' : 'text-foreground/80'
                  }`}
                >
                  {t(l.key)}
                </Link>
              )
            })}
          </div>
        </nav>
      )}
    </header>
  )
}
