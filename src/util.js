export const PRECIOS = { 'Running': 35, 'Running + Fuerza': 45, 'Completo': 55 }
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

// Catálogo de tarifas: online en dólares (o soles si paga desde Perú), presencial en soles (paquetes de clases)
export const NIVELES = { amateur: 'Amateur', alto: 'Alto rendimiento' }
export const CATALOGO = {
  online: {
    amateur: [{ n: 'Running', p: 35, pen: 119, eur: 32 }, { n: 'Running + Fuerza', p: 45, pen: 155, eur: 42 }, { n: 'Completo', p: 55, pen: 189, eur: 51 }],
    alto: [{ n: 'Alto rendimiento', p: 75, pen: 259, eur: 69 }]
  },
  presencial: {
    amateur: [{ n: '1 pista + 1 técnica', p: 160, c: 8 }, { n: '2 pistas + 1 técnica', p: 220, c: 12 }],
    alto: [{ n: '1 pista + 1 técnica', p: 220, c: 8 }, { n: '2 pistas + 1 técnica', p: 300, c: 12 }]
  }
}
export const DURACIONES = [{ k: 1, n: 'Mensual', d: 0 }, { k: 3, n: 'Trimestral', d: 0.10 }, { k: 6, n: 'Semestral', d: 0.15 }]
export const moneda = m => m === 'presencial' ? 'PEN' : 'USD'
export const dinero = (v, mon) => (mon === 'PEN' ? 'S/ ' : mon === 'EUR' ? '€' : '$') + (Math.round(v * 100) / 100).toLocaleString('es-PE')
export const tarifa = p => (CATALOGO[p.modalidad || 'online']?.[p.nivel || 'amateur'] || []).find(x => x.n === p.plan)
export const masMeses = (s, k) => { const d = parse(s); d.setMonth(d.getMonth() + k); d.setDate(d.getDate() - 1); return iso(d) }
