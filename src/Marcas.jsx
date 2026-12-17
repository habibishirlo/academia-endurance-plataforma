import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { iso, hoy, parse, corta } from './util.js'

const DIST = ['5K', '10K', '21K', '42K', 'Otra']
const aSeg = t => { const p = String(t).trim().split(':').map(Number); if (p.some(isNaN) || p.length < 2 || p.length > 3) return 0; return p.reduce((a, b) => a * 60 + b, 0) }

// Marcas personales (PB): las registra el alumno o el coach
export default function Marcas({ id }) {
  const [m, setM] = useState([])
  const [f, setF] = useState({ distancia: '10K', otra: '', tiempo: '', fecha: iso(hoy()), carrera: '' })
  const [err, setErr] = useState('')
  const cargar = () => supabase.from('marcas').select('*').eq('alumno_id', id).order('segundos').then(({ data }) => setM(data || []))
  useEffect(() => { cargar() }, [id])
  const set = k => e => setF({ ...f, [k]: e.target.value })

  async function agregar(e) {
    e.preventDefault(); setErr('')
    const segundos = aSeg(f.tiempo)
    if (!segundos) { setErr('Escribe el tiempo como h:mm:ss o mm:ss (ej.: 48:35 o 1:45:10).'); return }
    const distancia = f.distancia === 'Otra' ? (f.otra.trim() || 'Otra') : f.distancia
    const { error } = await supabase.from('marcas').insert({ alumno_id: id, distancia, tiempo: f.tiempo.trim(), segundos, fecha: f.fecha || null, carrera: f.carrera.trim() })
    if (error) { setErr(error.message); return }
    setF({ ...f, tiempo: '', carrera: '' }); cargar()
  }
  async function borrar(x) { await supabase.from('marcas').delete().eq('id', x.id); cargar() }

  const dists = [...new Set(m.map(x => x.distancia))].sort((a, b) => DIST.indexOf(a) - DIST.indexOf(b))
  return <div className="panel mt">
    <h2>Marcas personales (PB)</h2>
    {dists.length ? <div className="pbs">{dists.map(d => { const best = m.find(x => x.distancia === d); return <div key={d}><span>{d}</span><b>{best.tiempo}</b><em>{best.carrera || ''}{best.fecha ? ' · ' + corta(parse(best.fecha)) : ''}</em></div> })}</div>
      : <p className="mute">Aún no hay marcas registradas.</p>}
    <form className="up mt" onSubmit={agregar}>
      <label>Distancia<select value={f.distancia} onChange={set('distancia')}>{DIST.map(x => <option key={x}>{x}</option>)}</select></label>
      {f.distancia === 'Otra' ? <label>¿Cuál?<input value={f.otra} onChange={set('otra')} placeholder="15K" /></label> : <span />}
      <label>Tiempo<input value={f.tiempo} onChange={set('tiempo')} placeholder="48:35" required /></label>
      <label>Fecha<input type="date" value={f.fecha} onChange={set('fecha')} /></label>
      <label className="full">Carrera o lugar<input value={f.carrera} onChange={set('carrera')} placeholder="Ej.: Maratón de Lima" /></label>
      <div className="bar full"><button>Agregar marca</button></div>
      {err && <p className="err full">{err}</p>}
    </form>
    {m.length > 0 && <details className="hist"><summary>Historial de marcas ({m.length})</summary>
      {[...m].sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '')).map(x => <div key={x.id} className="hrow">
        <span><b>{x.distancia}</b> {x.tiempo}</span><span className="mute">{x.carrera}{x.fecha ? ' · ' + corta(parse(x.fecha)) : ''}</span>
        <button type="button" className="g sm danger" onClick={() => borrar(x)}>Borrar</button></div>)}
    </details>}
  </div>
}
