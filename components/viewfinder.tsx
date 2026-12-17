// Esquinas de visor: cuatro «L» finas en los bordes de una imagen, como el encuadre de una cámara.
// Detalle mínimo de «instrumento de vuelo». Se colocan dentro de un contenedor con `relative`.
// Con `group` en un padre, las esquinas se abren un poco al pasar el ratón (ver app/globals.css).
export function ViewfinderCorners({ onMedia = true }: { onMedia?: boolean }) {
  return (
    <span aria-hidden="true" className={`pointer-events-none absolute inset-0 ${onMedia ? 'vf-on-media' : ''}`}>
      <i className="vf-corner vf-corner--tl" />
      <i className="vf-corner vf-corner--tr" />
      <i className="vf-corner vf-corner--bl" />
      <i className="vf-corner vf-corner--br" />
    </span>
  )
}
