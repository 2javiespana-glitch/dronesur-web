'use client'

import { SITE_PARAM, isHackatonPath } from '@/lib/site-scope'

// Hace que TODAS las llamadas a /api que salen de una página de /hackaton lleguen marcadas con «?site=hackaton».
// Así el servidor guarda y lee en el espacio de datos de /hackaton (claves «hackaton:...») y nunca toca el de
// dronesur.es y /ual. Es el único sitio donde se hace: los paneles y formularios de siempre no cambian.
//
// La decisión se toma en cada llamada, según la dirección de la página en ese momento: si navegas de /hackaton a la
// web de siempre sin recargar, las llamadas dejan de llevar la marca. Y donde no hay marca (dronesur.es, /ual), todo
// funciona exactamente igual que antes.

function install() {
  if (typeof window === 'undefined') return
  const w = window as Window & { __siteFetchScope?: boolean }
  if (w.__siteFetchScope) return
  w.__siteFetchScope = true

  const original = window.fetch.bind(window)
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    try {
      if (isHackatonPath(window.location.pathname)) {
        const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : null
        if (raw) {
          const url = new URL(raw, window.location.origin)
          if (url.origin === window.location.origin && url.pathname.startsWith('/api/') && !url.searchParams.has(SITE_PARAM)) {
            url.searchParams.set(SITE_PARAM, 'hackaton')
            input = `${url.pathname}${url.search}${url.hash}`
          }
        }
      }
    } catch {
      // Si algo raro pasa con la dirección, la llamada sale tal cual.
    }
    return original(input, init)
  }
}

// Se instala al cargar este archivo y también al pintar el componente: así está listo antes de que cualquier
// panel de /hackaton haga su primera llamada.
install()

export function SiteFetchScope() {
  install()
  return null
}
