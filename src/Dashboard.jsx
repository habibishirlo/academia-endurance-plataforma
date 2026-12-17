import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { iso, parse, hoy, sumar, lunes, corta } from './util.js'
import { kmBloque, desdeAntigua } from './bloques.js'

const GRUPOS = [['suave', 'Calentamiento, rodaje y soltura', ['calentamiento', 'rodaje', 'soltura']], ['series', 'Series', ['series']], ['tempo', 'Tempo', ['tempo']], ['fondo', 'Fondo', ['fondo']]]
const DIST_KM = { '5K': 5, '10K': 10, '21K': 21.0975, '42K': 42.195 }
const kmDe = d => DIST_KM[d] ?? (Number(String(d).replace(',', '.').replace(/k(m)?$/i, '')) || 0)
const hms = t => { t = Math.round(t); const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), x = t % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0') }
const ritmo = (t, km) => hms(t / km) + '/km'

const f1 = n => (Math.round(n * 10) / 10).toString().replace('.', ',')
const ALTO = 150

// Panel de resultados: planificado vs realizado, cumplimiento, esfuerzo y sensaciones
export default function Dashboard({ id, version }) {
  const [d, setD] = useState(null)
  useEffect(() => {
    const desde = sumar(lunes(hoy()), -7 * 7)
    const hasta = sumar(lunes(hoy()), 7 * 3 - 1)
    supabase.from('sesiones').select('id, fecha, titulo, km_plan, bloques, calentamiento, principal, soltura, series_n, series_m, series_rec, series_ritmo, resultados(km, tiempo, sensacion, esfuerzo, comentario)')
      .eq('alumno_id', id).gte('fecha', iso(desde)).lte('fecha', iso(hasta)).order('fecha')
      .then(({ data }) => {
        const filas = (data || []).map(s => ({ ...s, r: Array.isArray(s.resultados) ? s.resultados[0] : s.resultados }))
        const sem = Array.from({ length: 10 }, (_, i) => ({ ini: sumar(desde, i * 7), p: 0, k: 0, n: 0, h: 0 }))
        filas.forEach(s => {
          const w = sem[Math.floor((parse(s.fecha) - desde) / (7 * 864e5))]
          if (!w) return
          w.p += Number(s.km_plan) || 0; w.n++
          if (s.r) { w.h++; w.k += Number(s.r.km) || 0 }
        })
        supabase.from('marcas').select('distancia, segundos, fecha').eq('alumno_id', id)
          .then(({ data: m }) => setD({ filas, sem, marcas: m || [] }))
      })
  }, [id, version])
  if (!d) return <div className="panel dash"><p className="mute">Cargando resultados…</p></div>

  const actual = iso(lunes(hoy()))
  const iAct = d.sem.findIndex(w => iso(w.ini) === actual)
  const esta = d.sem[iAct] || { p: 0, k: 0, n: 0, h: 0 }
  const ult = d.sem.slice(0, iAct + 1)
  const p8 = ult.reduce((t, w) => t + w.p, 0), k8 = ult.reduce((t, w) => t + w.k, 0)
  const pasadas = d.filas.filter(s => parse(s.fecha) <= hoy())
  const hechas = pasadas.filter(s => s.r)
  const cumpl = pasadas.length ? Math.round(hechas.length / pasadas.length * 100) : 0
  const esf = hechas.filter(s => s.r.esfuerzo)
  const esfProm = esf.length ? f1(esf.reduce((t, s) => t + s.r.esfuerzo, 0) / esf.length) : '—'
  const sens = {}; hechas.forEach(s => { if (s.r.sensacion) sens[s.r.sensacion] = (sens[s.r.sensacion] || 0) + 1 })
  const mx = Math.max(1, ...d.sem.map(w => Math.max(w.p, w.k)))
  const recientes = [...hechas].reverse().slice(0, 5)

  // Volumen por tipo (últimas 8 semanas, planificado)
  const ini8 = iso(d.sem[0].ini), fin8 = iso(sumar(d.sem[iAct]?.ini || hoy(), 6))
  const tipo = Object.fromEntries(GRUPOS.map(g => [g[0], 0]))
  let minFz = 0
  d.filas.filter(s => s.fecha >= ini8 && s.fecha <= fin8).forEach(s => desdeAntigua(s).forEach(b => {
    const g = GRUPOS.find(g => g[2].includes(b.tipo)); if (g) tipo[g[0]] += kmBloque(b)
    if (['fuerza', 'movilidad'].includes(b.tipo)) minFz += Number(b.min) || 0
  }))
  const totTipo = Object.values(tipo).reduce((a, b) => a + b, 0)

  // Predicción de carrera (fórmula de Riegel) a partir de tus marcas
  const base = d.marcas.map(x => ({ ...x, km: kmDe(x.distancia) })).filter(x => x.km > 0)
  const pred = Object.entries(DIST_KM).map(([n, km]) => {
    const op = base.map(b => ({ t: b.segundos * Math.pow(km / b.km, 1.06), de: b })).sort((a, b) => a.t - b.t)[0]
    return op && { n, km, t: op.t, de: op.de }
  }).filter(Boolean)

  return <div className="panel dash">
    <h2>Resultados</h2>
    <div className="kpis4">
      <div><span>Esta semana</span><b>{f1(esta.k)} <small>/ {f1(esta.p)} km</small></b><em>realizado / planificado</em></div>
      <div><span>Últimas 8 semanas</span><b>{f1(k8)} <small>/ {f1(p8)} km</small></b><em>realizado / planificado</em></div>
      <div><span>Sesiones cumplidas</span><b>{cumpl}%</b><em>{hechas.length} de {pasadas.length} hasta hoy</em></div>
      <div><span>Esfuerzo promedio</span><b>{esfProm}<small>/10</small></b><em>{Object.entries(sens).sort((a, b) => b[1] - a[1])[0]?.[0] || 'sin registros'}</em></div>
    </div>
    <h3>Kilometraje semanal</h3>
    <div className="chart" role="img" aria-label="Kilometraje semanal planificado y realizado">
      {d.sem.map((w, i) => <div key={i} className={i === iAct ? 'col act' : 'col'}>
        <em>{f1(w.k)}<small>/{f1(w.p)}</small></em>
        <div className="bars" style={{ height: ALTO }}>
          <i className="plan" style={{ height: Math.round(w.p / mx * ALTO) }} />
          <i style={{ height: Math.round(w.k / mx * ALTO) }} />
        </div>
        <span>{corta(w.ini)}</span>
      </div>)}
    </div>
    <p className="sample"><i className="ley plan" /> planificado <i className="ley" /> realizado · la semana actual está marcada</p>
    <div className="g2 dash2">
      <div>
        <h3>Volumen por tipo · 8 semanas</h3>
        {totTipo ? GRUPOS.map(([k, n]) => <div key={k} className="tipo">
          <span>{n}</span><b>{f1(tipo[k])} km</b>
          <div><i className={'t-' + k} style={{ width: Math.round(tipo[k] / totTipo * 100) + '%' }} /></div>
        </div>) : <p className="mute">Sin sesiones planificadas en este periodo.</p>}
        {minFz > 0 && <p className="sample">Fuerza y movilidad: {minFz} min planificados</p>}
      </div>
      <div>
        <h3>Predicción de carrera</h3>
        {pred.length ? <><div className="pred">{pred.map(x => <div key={x.n}><span>{x.n}</span><b>{hms(x.t)}</b><em>{ritmo(x.t, x.km)}</em></div>)}</div>
          <p className="sample">Estimado con tus marcas personales. Es una referencia: depende del entrenamiento y del recorrido.</p></>
          : <p className="mute">Registra una marca personal (abajo a la derecha) y aquí verás tu tiempo estimado en 5K, 10K, 21K y 42K.</p>}
      </div>
    </div>
    <h3>Últimos entrenamientos registrados</h3>
    {recientes.length ? <table className="stack"><thead><tr><th>Fecha</th><th>Sesión</th><th>Km</th><th>Tiempo</th><th>Sensación</th><th>Esfuerzo</th></tr></thead>
      <tbody>{recientes.map(s => <tr key={s.id}>
        <td data-l="Fecha">{corta(parse(s.fecha))}</td><td data-l="Sesión">{s.titulo}</td>
        <td data-l="Km">{s.r.km ? f1(Number(s.r.km)) : '—'}{s.km_plan ? <small className="mute"> / {f1(Number(s.km_plan))}</small> : null}</td>
        <td data-l="Tiempo">{s.r.tiempo || '—'}</td><td data-l="Sensación">{s.r.sensacion || '—'}</td><td data-l="Esfuerzo">{s.r.esfuerzo || '—'}</td>
      </tr>)}</tbody></table> : <p className="mute">Todavía no hay entrenamientos registrados.</p>}
  </div>
}
