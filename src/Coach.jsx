import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { PRECIOS, estado, corta, parse } from './util.js'
import Alumno from './Alumno.jsx'

const FILTROS = [
  ['all', 'Matriculados'], ['ok', 'Pagados al día'], ['warn', 'Vencen en 7 días'], ['bad', 'Vencidos'], ['pend', 'Pendientes de pago']
]

export default function Coach() {
  const [alumnos, setAlumnos] = useState(null)
  const [filtro, setFiltro] = useState('all')
  const [q, setQ] = useState('')
  const [abierto, setAbierto] = useState(null)

  async function cargar() {
    const { data } = await supabase.from('profiles').select('*').eq('rol', 'alumno').order('nombre')
    setAlumnos((data || []).map(p => ({ ...p, est: estado(p) })))
  }
  useEffect(() => { cargar() }, [])

  if (abierto) return <Alumno id={abierto} esCoach onVolver={() => { setAbierto(null); cargar() }} />
  if (!alumnos) return <p>Cargando alumnos…</p>

  const c = { all: alumnos.length, ok: 0, warn: 0, bad: 0, pend: 0 }
  alumnos.forEach(a => c[a.est.k]++)
  const ingreso = alumnos.filter(a => ['ok', 'warn'].includes(a.est.k)).reduce((s, a) => s + (PRECIOS[a.plan] || 0), 0)
  const filas = alumnos
    .filter(a => (filtro === 'all' || a.est.k === filtro) && (a.nombre + ' ' + a.email).toLowerCase().includes(q.toLowerCase()))
    .sort((x, y) => (x.est.dias ?? -999) - (y.est.dias ?? -999))

  return <>
    <h1 className="h1">Panel del coach</h1>
    <p className="sample">Ingreso mensual activo: <b>${ingreso}</b></p>
    <div className="kpis">
      {FILTROS.map(([k, t]) => <button key={k} className={`kpi k-${k} ${filtro === k ? 'on' : ''}`} onClick={() => setFiltro(k)}><b>{c[k]}</b><span>{t}</span></button>)}
    </div>
    <div className="panel">
      <div className="bar"><input placeholder="Buscar alumno" aria-label="Buscar alumno" value={q} onChange={e => setQ(e.target.value)} /></div>
      <table className="stack"><thead><tr><th>Alumno</th><th>Plan</th><th>Objetivo</th><th>Vence</th><th>Estado</th></tr></thead>
        <tbody>
          {filas.map(a => <tr key={a.id} tabIndex={0} onClick={() => setAbierto(a.id)} onKeyDown={e => e.key === 'Enter' && setAbierto(a.id)}>
            <td data-l="Alumno"><b>{a.nombre || a.email}</b><br /><small className="mute">{a.pais} · {a.email}</small></td>
            <td data-l="Plan">{a.plan ? `${a.plan} · $${PRECIOS[a.plan]}` : '—'}</td>
            <td data-l="Objetivo">{a.objetivo || '—'}</td>
            <td data-l="Vence">{a.vence ? corta(parse(a.vence)) : '—'}</td>
            <td data-l="Estado"><span className={`pill p-${a.est.k}`}>{a.est.txt}{a.est.k === 'warn' ? ` · ${a.est.dias} d` : ''}</span></td>
          </tr>)}
          {!filas.length && <tr><td colSpan={5}>{alumnos.length ? 'Sin alumnos en este filtro.' : 'Aún no hay alumnos. Comparte el enlace de la plataforma para que se registren.'}</td></tr>}
        </tbody></table>
    </div>
  </>
}
