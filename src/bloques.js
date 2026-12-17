// Bloques de una sesión: cada uno suma al kilometraje
export const TIPOS = {
  calentamiento: { n: 'Calentamiento', campos: ['km', 'ritmo', 'nota'], def: { km: 2, nota: 'Trote suave + calentamiento dinámico' } },
  rodaje: { n: 'Rodaje', campos: ['km', 'ritmo', 'nota'], def: { km: 8, ritmo: '', nota: 'Z2, ritmo conversacional' } },
  series: { n: 'Series', campos: ['reps', 'metros', 'ritmo', 'rec', 'rec_m', 'nota'], def: { reps: 6, metros: 1000, ritmo: '4:40', rec: '2 min trote', rec_m: 200 } },
  tempo: { n: 'Tempo por bloques', campos: ['reps', 'metros', 'ritmo', 'rec', 'rec_m', 'nota'], def: { reps: 3, metros: 2000, ritmo: '4:50', rec: '2 min trote', rec_m: 400 } },
  fondo: { n: 'Fondo', campos: ['km', 'ritmo', 'nota'], def: { km: 16, nota: 'Últimos km a ritmo objetivo' } },
  soltura: { n: 'Soltura', campos: ['km', 'nota'], def: { km: 2, nota: 'Trote suave + estiramiento' } },
  fuerza: { n: 'Fuerza', campos: ['min', 'nota'], def: { min: 40, nota: 'Circuito de corredores' } },
  movilidad: { n: 'Estiramiento / movilidad', campos: ['min', 'nota'], def: { min: 20, nota: '' } },
}
const num = v => Number(String(v ?? '').replace(',', '.')) || 0
export const kmBloque = b => ['series', 'tempo'].includes(b.tipo)
  ? (num(b.reps) * num(b.metros) + Math.max(num(b.reps) - 1, 0) * num(b.rec_m)) / 1000
  : num(b.km)
export const kmTotal = bs => Math.round(bs.reduce((t, b) => t + kmBloque(b), 0) * 100) / 100
export function texto(b) {
  const t = TIPOS[b.tipo]?.n || b.tipo
  const km = kmBloque(b)
  let d = ''
  if (['series', 'tempo'].includes(b.tipo)) d = `${b.reps} × ${num(b.metros) >= 1000 ? num(b.metros) / 1000 + ' km' : b.metros + ' m'}${b.ritmo ? ' a ' + b.ritmo + '/km' : ''}${b.rec ? ' · rec. ' + b.rec : ''}`
  else if (b.min) d = `${b.min} min`
  else if (b.ritmo) d = `a ${b.ritmo}/km`
  return { t, d: [d, b.nota].filter(Boolean).join(' · '), km }
}
// Convierte sesiones antiguas (sin bloques) en bloques
export function desdeAntigua(s) {
  if (s.bloques?.length) return s.bloques
  const bs = []
  if (s.calentamiento) bs.push({ tipo: 'calentamiento', km: '', nota: s.calentamiento })
  if (s.series_n) bs.push({ tipo: 'series', reps: s.series_n, metros: s.series_m, ritmo: s.series_ritmo || '', rec: s.series_rec || '', rec_m: '', nota: s.principal || '' })
  else if (s.principal) bs.push({ tipo: 'rodaje', km: s.km_plan || '', nota: s.principal })
  if (s.soltura) bs.push({ tipo: 'soltura', km: '', nota: s.soltura })
  return bs
}
