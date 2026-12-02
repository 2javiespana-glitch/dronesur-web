// El admin de /hackaton es el mismo de siempre (app/admin), pero como la dirección empieza por /hackaton, todo lo que
// guarda y lee va al espacio de datos de /hackaton (ver components/site-fetch-scope.tsx). No toca lo de dronesur.es.
export { default } from '@/app/admin/page'
