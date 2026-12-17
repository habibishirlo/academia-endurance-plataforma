export const PRECIOS = { 'Running': 52, 'Running + Fuerza': 72, 'Completo': 92 }
export const PLANES = Object.keys(PRECIOS)
export const OBJETIVOS = ['5K', '10K', '21K', '42K']
export const SENSACIONES = ['Muy bien', 'Bien', 'Normal', 'Cansado', 'Con molestia']
export const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

const pad = n => String(n).padStart(2, '0')
// Fechas siempre en hora local, nunca UTC
export const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export const hoy = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d }
export const sumar = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }
export const lunes = d => sumar(d, -((d.getDay() + 6) % 7))
export const corta = d => d.toLocaleDateString('es-PE', { day: 'numeric', month: 'short' })

export function estado(p) {
  if (!p.vence) return { k: 'pend', txt: 'Pendiente de pago', dias: null }
  const dias = Math.round((parse(p.vence) - hoy()) / 864e5)
  if (dias < 0) return { k: 'bad', txt: 'Vencido', dias }
  if (dias <= 7) return { k: 'warn', txt: 'Por vencer', dias }
  return { k: 'ok', txt: 'Pagado', dias }
}

export const seg = t => { const [m, s] = String(t).split(':').map(Number); return m * 60 + (s || 0) }
export const seriesTxt = s => s.series_n ? `${s.series_n} × ${s.series_m} m · rec. ${s.series_rec || '-'} · ritmo ${s.series_ritmo || '-'}/km` : ''

export const MODALIDADES = { online: 'Online', presencial: 'Presencial' }
export const dias = (a, b) => Math.round((parse(b) - parse(a)) / 864e5) + 1   // inclusivo
export const sumarDias = (s, n) => iso(sumar(parse(s), n))
export const masUnMes = s => { const d = parse(s); d.setMonth(d.getMonth() + 1); d.setDate(d.getDate() - 1); return iso(d) }

// Clases del periodo pagado actual (presencial): contratadas + arrastre - asistidas
export function clasesPeriodo(pagos, asist) {
  const pago = [...pagos].sort((a, b) => b.desde.localeCompare(a.desde))[0]
  if (!pago || pago.clases == null) return null
  const total = pago.clases + (pago.arrastre || 0)
  const usadas = asist.filter(a => a.fecha >= pago.desde && a.fecha <= pago.hasta).length
  return { pago, total, usadas, quedan: Math.max(0, total - usadas) }
}
