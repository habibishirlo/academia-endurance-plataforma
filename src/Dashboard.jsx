import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { iso, parse, hoy, sumar, lunes, corta } from './util.js'

const f1 = n => (Math.round(n * 10) / 10).toString().replace('.', ',')
const ALTO = 150

// Panel de resultados: planificado vs realizado, cumplimiento, esfuerzo y sensaciones
export default function Dashboard({ id, version }) {
  const [d, setD] = useState(null)
  useEffect(() => {
    const desde = sumar(lunes(hoy()), -7 * 7)
    const hasta = sumar(lunes(hoy()), 7 * 3 - 1)
    supabase.from('sesiones').select('id, fecha, titulo, km_plan, resultados(km, tiempo, sensacion, esfuerzo, comentario)')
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
        setD({ filas, sem })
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
    <h3>Últimos entrenamientos registrados</h3>
    {recientes.length ? <table className="stack"><thead><tr><th>Fecha</th><th>Sesión</th><th>Km</th><th>Tiempo</th><th>Sensación</th><th>Esfuerzo</th></tr></thead>
      <tbody>{recientes.map(s => <tr key={s.id}>
        <td data-l="Fecha">{corta(parse(s.fecha))}</td><td data-l="Sesión">{s.titulo}</td>
        <td data-l="Km">{s.r.km ? f1(Number(s.r.km)) : '—'}{s.km_plan ? <small className="mute"> / {f1(Number(s.km_plan))}</small> : null}</td>
        <td data-l="Tiempo">{s.r.tiempo || '—'}</td><td data-l="Sensación">{s.r.sensacion || '—'}</td><td data-l="Esfuerzo">{s.r.esfuerzo || '—'}</td>
      </tr>)}</tbody></table> : <p className="mute">Todavía no hay entrenamientos registrados.</p>}
  </div>
}
