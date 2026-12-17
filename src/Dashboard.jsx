import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase.js'
import { iso, parse, hoy, sumar, lunes, corta } from './util.js'
import { kmBloque, desdeAntigua } from './bloques.js'

const GRUPOS = [['suave', 'Calentamiento, rodaje y soltura', ['calentamiento', 'rodaje', 'soltura']], ['series', 'Series', ['series']], ['tempo', 'Tempo', ['tempo']], ['fondo', 'Fondo', ['fondo']]]
const DIST_KM = { '5K': 5, '10K': 10, '21K': 21.0975, '42K': 42.195 }
const kmDe = d => DIST_KM[d] ?? (Number(String(d).replace(',', '.').replace(/k(m)?$/i, '')) || 0)
const hms = t => { t = Math.round(t); const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), x = t % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0') }
const ritmo = (t, km) => hms(t / km) + '/km'

const f1 = n => (Math.round(n * 10) / 10).toString().replace('.', ',')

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

  const pct = (a, b) => b ? Math.min(100, Math.round(a / b * 100)) : 0
  const sensTop = Object.entries(sens).sort((a, b) => b[1] - a[1])[0]?.[0]
  return <div className="dash">
    <div className="dh"><h2>Resultados</h2><span>Últimas 8 semanas y próximas 2</span></div>
    <div className="dk4">
      <Tile t="Esta semana" v={f1(esta.k)} u={`/ ${f1(esta.p)} km`} p={pct(esta.k, esta.p)} n={`${pct(esta.k, esta.p)}% de lo planificado`} />
      <Tile t="Últimas 8 semanas" v={f1(k8)} u={`/ ${f1(p8)} km`} p={pct(k8, p8)} n={`${pct(k8, p8)}% de lo planificado`} />
      <Tile t="Sesiones cumplidas" v={cumpl} u="%" p={cumpl} n={`${hechas.length} de ${pasadas.length} hasta hoy`} />
      <div className="tile"><span>Esfuerzo promedio</span><b>{esfProm}<small>/10</small></b>
        <div className="seg" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} className={i < Math.round(Number(String(esfProm).replace(',', '.')) || 0) ? 'on' : ''} />)}</div>
        <em>{sensTop ? 'Se siente: ' + sensTop : 'Sin registros aún'}</em></div>
    </div>

    <div className="dcard">
      <div className="dch"><h3>Kilometraje semanal</h3>
        <div className="lg"><span><i className="sw plan" />Planificado</span><span><i className="sw real" />Realizado</span></div></div>
      <Grafico sem={d.sem} iAct={iAct} />
    </div>

    <div className="dgrid">
      <div className="dcard">
        <h3>Volumen por tipo</h3>
        {totTipo ? <>
          <div className="stack100" role="img" aria-label="Kilómetros por tipo de entrenamiento">
            {GRUPOS.filter(([k]) => tipo[k] > 0).map(([k, n]) => <i key={k} className={'c-' + k} style={{ flexGrow: tipo[k] }} title={`${n}: ${f1(tipo[k])} km`} />)}
          </div>
          <ul className="tl">{GRUPOS.map(([k, n]) => <li key={k}><i className={'sw c-' + k} /><span>{n}</span><b>{f1(tipo[k])} km</b><em>{Math.round(tipo[k] / totTipo * 100)}%</em></li>)}</ul>
          {minFz > 0 && <p className="dn">Fuerza y movilidad: <b>{minFz} min</b> planificados</p>}
        </> : <p className="dn">Sin sesiones planificadas en este periodo.</p>}
      </div>
      <div className="dcard">
        <h3>Predicción de carrera</h3>
        {pred.length ? <><div className="pr4">{pred.map(x => <div key={x.n}><span>{x.n}</span><b>{hms(x.t)}</b><em>{ritmo(x.t, x.km)}</em></div>)}</div>
          <p className="dn">Calculado con tus marcas personales. Es una referencia: depende del entrenamiento y del recorrido.</p></>
          : <p className="dn">Registra una marca personal y aquí verás tu tiempo estimado en 5K, 10K, 21K y 42K.</p>}
      </div>
    </div>

    <div className="dcard">
      <h3>Últimos entrenamientos</h3>
      {recientes.length ? <table className="stack dt"><thead><tr><th>Fecha</th><th>Sesión</th><th>Km</th><th>Tiempo</th><th>Sensación</th><th>Esfuerzo</th></tr></thead>
        <tbody>{recientes.map(s => <tr key={s.id}>
          <td data-l="Fecha">{corta(parse(s.fecha))}</td><td data-l="Sesión">{s.titulo}</td>
          <td data-l="Km"><b>{s.r.km ? f1(Number(s.r.km)) : '—'}</b>{s.km_plan ? <small> / {f1(Number(s.km_plan))}</small> : null}</td>
          <td data-l="Tiempo">{s.r.tiempo || '—'}</td><td data-l="Sensación">{s.r.sensacion || '—'}</td>
          <td data-l="Esfuerzo">{s.r.esfuerzo ? <span className="ef">{s.r.esfuerzo}/10</span> : '—'}</td>
        </tr>)}</tbody></table> : <p className="dn">Todavía no hay entrenamientos registrados.</p>}
    </div>
  </div>
}

function Tile({ t, v, u, p, n }) {
  return <div className="tile"><span>{t}</span><b>{v}<small className={u.includes("km") ? "km" : ""}> {u}</small></b>
    <div className="pbar" role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100} aria-label={t}><i style={{ width: p + '%' }} /></div><em>{n}</em></div>
}

// Gráfico de barras: planificado (fondo) y realizado (naranja) por semana
function Grafico({ sem, iAct }) {
  const [hov, setHov] = useState(null)
  const [W, setW] = useState(640)
  const ref = useRef(null)
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))))
    if (ref.current) ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  const H = 240, L = 30, B = 26, T = 18
  const mx = Math.max(10, ...sem.map(w => Math.max(w.p, w.k)))
  const paso = mx > 80 ? 20 : mx > 40 ? 10 : 5
  const top = Math.ceil(mx / paso) * paso
  const y = v => T + (H - T - B) * (1 - v / top)
  const cw = (W - L) / sem.length, bw = Math.min(22, cw * 0.32)
  const ticks = Array.from({ length: top / paso + 1 }, (_, i) => i * paso)
  const barra = (x, v, cls) => { const h = Math.max(0, y(0) - y(v)); if (!h) return null; const r = Math.min(4, h); return <path className={cls} d={`M${x},${y(0)} V${y(v) + r} Q${x},${y(v)} ${x + r},${y(v)} H${x + bw - r} Q${x + bw},${y(v)} ${x + bw},${y(v) + r} V${y(0)} Z`} /> }
  const w = hov != null ? sem[hov] : null
  const corto = W < 520
  return <div className="gwrap" ref={ref}>
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="gsvg" role="img" aria-label="Kilometraje semanal planificado y realizado">
      {ticks.map(t => <g key={t}><line x1={L} x2={W} y1={y(t)} y2={y(t)} className={t ? 'gl' : 'g0'} /><text x={L - 8} y={y(t) + 4} className="gy">{t}</text></g>)}
      {sem.map((s, i) => { const cx = L + cw * i + cw / 2
        return <g key={i} onMouseEnter={() => setHov(i)} onMouseLeave={() => setHov(null)} onFocus={() => setHov(i)} onBlur={() => setHov(null)} tabIndex={0}>
          <rect x={L + cw * i} y={T} width={cw} height={H - T - B + 4} className={i === iAct ? 'gact' : 'ghit'} rx="8" />
          {barra(cx - bw - 1, s.p, 'gp')}{barra(cx + 1, s.k, i > iAct ? 'gf' : 'gr')}
          {i === iAct && s.k > 0 && <text x={cx + 1 + bw / 2} y={y(s.k) - 6} className="gv">{f1(s.k)}</text>}
          {(!corto || i === iAct || (i % 2 === 0 && Math.abs(i - iAct) > 1)) && <text x={cx} y={H - 6} className={i === iAct ? 'gx on' : 'gx'}>{i === iAct ? (corto ? 'Hoy' : 'Esta sem.') : (corto ? s.ini.getDate() + '/' + (s.ini.getMonth() + 1) : corta(s.ini))}</text>}
        </g> })}
    </svg>
    {w && <div className="tip" style={{ left: `${((L + cw * hov + cw / 2) / W) * 100}%` }}>
      <b>Semana del {corta(w.ini)}</b><span><i className="sw real" />Realizado <b>{f1(w.k)} km</b></span><span><i className="sw plan" />Planificado <b>{f1(w.p)} km</b></span><span>{w.h} de {w.n} sesiones</span></div>}
  </div>
}
