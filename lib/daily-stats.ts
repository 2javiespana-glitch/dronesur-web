// Total de visitas por DÍA (día de Madrid), guardado SIN caducidad para ver cómo varían las visitas a lo largo de
// meses y años en el admin (calendarios de 30 días, 90 días e historial).
//
// Los contadores por provincia y por hora caducan a los ~13 meses; este no: es un solo mapa «día → visitas»
// (un número por día, unos pocos KB al año) y no guarda ningún dato de la persona.
//   · dronesur:visits:daily        mapa  campo «AAAA-MM-DD» → visitas de ese día
//   · dronesur:visits:daily:ready  marca de que el mapa ya se rellenó con los contadores por día que existían
// Se suma en POST /api/visits, se lee en GET /api/daily y se borra junto al resto en DELETE /api/visits.

export const DAILY_KEY = 'dronesur:visits:daily'
export const DAILY_READY_KEY = 'dronesur:visits:daily:ready'

// Contador por día y provincia que ya guarda /api/visits (de él sale el relleno inicial del historial).
export const VISITS_DAY_KEY = (day: string) => `dronesur:visits:day:${day}`

// Hasta cuántos días atrás existen contadores por día (los que caducan a los ~13 meses).
export const BACKFILL_DAYS = 400
