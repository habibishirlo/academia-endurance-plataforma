import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { MODALIDADES, NIVELES, estado, corta, parse, clasesPeriodo, tarifa, moneda, dinero } from './util.js'
import Alumno from './Alumno.jsx'

const FILTROS = [
  ['all', 'Matriculados'], ['ok', 'Pagados al día'], ['warn', 'Vencen en 7 días'], ['bad', 'Vencidos'], ['pend', 'Pendientes de pago']
]

export default function Coach() {
  const [alumnos, setAlumnos] = useState(null)
  const [filtro, setFiltro] = useState('all')
  const [q, setQ] = useState('')
  const [mod, setMod] = useState('todos')
  const [niv, setNiv] = useState('todos')
  const [abierto, setAbierto] = useState(null)

  async function cargar() {
    const [{ data }, { data: pagos }, { data: asist }] = await Promise.all([
      supabase.from('profiles').select('*').eq('rol', 'alumno').order('nombre'),
      supabase.from('pagos').select('alumno_id,desde,hasta,monto,moneda,clases,arrastre'),
      supabase.from('asistencias').select('alumno_id,fecha')
    ])
    setAlumnos((data || []).map(p => {
      const pg = (pagos || []).filter(x => x.alumno_id === p.id)
      const ultimo = [...pg].sort((a, b) => b.desde.localeCompare(a.desde))[0]
      return { ...p, est: estado(p), mon: ultimo?.moneda || moneda(p.modalidad), monto: ultimo?.monto != null ? Number(ultimo.monto) / (ultimo.hasta && ultimo.desde ? Math.max(1, Math.round((new Date(ultimo.hasta) - new Date(ultimo.desde)) / (30.4 * 864e5))) : 1) : (tarifa(p)?.p ?? 0),
        per: p.modalidad === 'presencial' ? clasesPeriodo(pg, (asist || []).filter(x => x.alumno_id === p.id)) : null }
    }))
  }
  useEffect(() => { cargar() }, [])

  if (abierto) return <Alumno id={abierto} esCoach onVolver={() => { setAbierto(null); cargar() }} />
  if (!alumnos) return <p>Cargando alumnos…</p>

  const lista = alumnos.filter(a => (mod === 'todos' || a.modalidad === mod) && (niv === 'todos' || (a.nivel || 'amateur') === niv))
  const c = { all: lista.length, ok: 0, warn: 0, bad: 0, pend: 0 }
  lista.forEach(a => c[a.est.k]++)
  const act = lista.filter(a => ['ok', 'warn'].includes(a.est.k))
  const suma = m => act.filter(a => a.mon === m).reduce((s, a) => s + a.monto, 0)
  const usd = suma('USD'), pen = suma('PEN'), eur = suma('EUR')
  const filas = lista
    .filter(a => (filtro === 'all' || a.est.k === filtro) && (a.nombre + ' ' + a.email).toLowerCase().includes(q.toLowerCase()))
    .sort((x, y) => (x.est.dias ?? -999) - (y.est.dias ?? -999))

  return <>
    <h1 className="h1">Panel del coach</h1>
    <div className="k-mod">{[['todos', 'Todos'], ['online', 'Online'], ['presencial', 'Presencial']].map(([k, t]) =>
      <button key={k} className={mod === k ? 'sm' : 'g sm'} onClick={() => setMod(k)}>{t} ({k === 'todos' ? alumnos.length : alumnos.filter(a => a.modalidad === k).length})</button>)}
      <span className="sep" />
      {[['todos', 'Todos los niveles'], ['amateur', 'Amateur'], ['alto', 'Alto rendimiento']].map(([k, t]) =>
      <button key={k} className={niv === k ? 'sm' : 'g sm'} onClick={() => setNiv(k)}>{t}</button>)}</div>
    <p className="sample">Ingreso mensual activo: <b>{dinero(usd, 'USD')}</b> · <b>{dinero(pen, 'PEN')}</b>{eur ? <> · <b>{dinero(eur, 'EUR')}</b></> : null}</p>
    <div className="kpis">
      {FILTROS.map(([k, t]) => <button key={k} className={`kpi k-${k} ${filtro === k ? 'on' : ''}`} onClick={() => setFiltro(k)}><b>{c[k]}</b><span>{t}</span></button>)}
    </div>
    <div className="panel">
      <div className="bar"><input placeholder="Buscar alumno" aria-label="Buscar alumno" value={q} onChange={e => setQ(e.target.value)} /></div>
      <table className="stack"><thead><tr><th>Alumno</th><th>Modalidad</th><th>Plan / clases</th><th>Objetivo</th><th>Vence</th><th>Estado</th></tr></thead>
        <tbody>
          {filas.map(a => <tr key={a.id} tabIndex={0} onClick={() => setAbierto(a.id)} onKeyDown={e => e.key === 'Enter' && setAbierto(a.id)}>
            <td data-l="Alumno"><b>{a.nombre || a.email}</b><br /><small className="mute">{a.pais} · {a.email}</small></td>
            <td data-l="Modalidad">{MODALIDADES[a.modalidad]}<br /><small className="mute">{NIVELES[a.nivel || 'amateur']}</small></td>
            <td data-l="Plan / clases">{a.modalidad === 'presencial' ? (a.per ? `Le quedan ${a.per.quedan} de ${a.per.total}` : `${a.clases_mes} clases/mes`) : (a.plan ? `${a.plan} · ${tarifa(a) ? dinero(a.mon === 'PEN' && tarifa(a).pen ? tarifa(a).pen : a.mon === 'EUR' && tarifa(a).eur ? tarifa(a).eur : tarifa(a).p, a.mon) : ''}` : '—')}{a.modalidad === 'presencial' && a.plan ? <><br /><small className="mute">{a.plan}</small></> : null}</td>
            <td data-l="Objetivo">{a.objetivo || '—'}</td>
            <td data-l="Vence">{a.vence ? corta(parse(a.vence)) : '—'}</td>
            <td data-l="Estado"><span className={`pill p-${a.est.k}`}>{a.est.txt}{a.est.k === 'warn' ? ` · ${a.est.dias} d` : ''}</span></td>
          </tr>)}
          {!filas.length && <tr><td colSpan={6}>{alumnos.length ? 'Sin alumnos en este filtro.' : 'Aún no hay alumnos. Comparte el enlace de la plataforma para que se registren.'}</td></tr>}
        </tbody></table>
    </div>
  </>
}
