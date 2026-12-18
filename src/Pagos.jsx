import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { OBJETIVOS, MODALIDADES, NIVELES, CATALOGO, DURACIONES, moneda, dinero, tarifa, masMeses, iso, hoy, parse, corta, dias, sumarDias, masUnMes, clasesPeriodo } from './util.js'

// Pagos, pausas y asistencia de un alumno
export default function Pagos({ p, esCoach, recargar }) {
  const [pagos, setPagos] = useState([])
  const [pausas, setPausas] = useState([])
  const [asist, setAsist] = useState([])
  const [err, setErr] = useState('')
  const id = p.id
  const presencial = p.modalidad === 'presencial'

  async function cargar() {
    const [a, b, c] = await Promise.all([
      supabase.from('pagos').select('*').eq('alumno_id', id).order('desde', { ascending: false }),
      supabase.from('pausas').select('*').eq('alumno_id', id).order('desde', { ascending: false }),
      supabase.from('asistencias').select('*').eq('alumno_id', id).order('fecha', { ascending: false })
    ])
    setPagos(a.data || []); setPausas(b.data || []); setAsist(c.data || [])
  }
  useEffect(() => { cargar() }, [id, p.vence])

  async function correr(...promesas) {
    setErr('')
    for (const pr of promesas) { const { error } = await pr; if (error) { setErr(error.message); return false } }
    await cargar(); await recargar(); return true
  }

  const per = clasesPeriodo(pagos, asist)
  const pausaHoy = pausas.find(x => x.desde <= iso(hoy()) && x.hasta >= iso(hoy()))

  return <>
    {esCoach && <Ficha p={p} correr={correr} />}
    <div className="g2 pagos">
      <div className="panel">
        <h2>{presencial ? 'Clases presenciales' : 'Suscripción online'} <span className="pill p-mod">{MODALIDADES[p.modalidad]} · {NIVELES[p.nivel || 'amateur']}</span></h2>
        {pausaHoy && <p className="aviso">En pausa hasta el {corta(parse(pausaHoy.hasta))}{pausaHoy.motivo ? ' · ' + pausaHoy.motivo : ''}</p>}
        {presencial && (per
          ? <div className="clases">
              <div><b>{per.total}</b><span>clases del periodo{per.pago.arrastre ? ` (${per.pago.clases} + ${per.pago.arrastre} pendientes)` : ''}</span></div>
              <div><b>{per.usadas}</b><span>asistió</span></div>
              <div className="ok"><b>{per.quedan}</b><span>le quedan</span></div>
              <small className="mute full">Periodo del {corta(parse(per.pago.desde))} al {corta(parse(per.pago.hasta))}. Las que no use pasan al siguiente pago.</small>
            </div>
          : <p className="mute">Aún no hay un pago registrado con clases.</p>)}
        {presencial && <Asistencia id={id} asist={asist} per={per} esCoach={esCoach} correr={correr} />}
        {esCoach && <NuevoPago p={p} per={per} correr={correr} />}
        {pagos.length > 0 && <details className="hist"><summary>Historial de pagos ({pagos.length})</summary>
          {pagos.map(x => <div key={x.id} className="hrow">
            <span><b>{corta(parse(x.desde))} – {corta(parse(x.hasta))}</b>{x.monto != null ? ' · ' + dinero(Number(x.monto), x.moneda) : ''}{x.paquete ? ' · ' + x.paquete : ''}</span>
            <span className="mute">{x.clases != null ? `${x.clases} clases${x.arrastre ? ' + ' + x.arrastre + ' pendientes' : ''}` : ''}{x.nota ? ' · ' + x.nota : ''}</span>
            {esCoach && <button type="button" className="g sm danger" onClick={() => correr(supabase.from('pagos').delete().eq('id', x.id))}>Borrar</button>}
          </div>)}
        </details>}
      </div>
      <Pausas p={p} pausas={pausas} esCoach={esCoach} correr={correr} />
    </div>
    {err && <p className="err">{err}</p>}
  </>
}

function Ficha({ p, correr }) {
  const [f, setF] = useState({ modalidad: p.modalidad, nivel: p.nivel || 'amateur', plan: p.plan || '', objetivo: p.objetivo || '', clases_mes: p.clases_mes, vence: p.vence || '' })
  const opciones = CATALOGO[f.modalidad][f.nivel]
  const set = k => e => {
    const v = e.target.value, n = { ...f, [k]: v }
    if (k === 'modalidad' || k === 'nivel') { const op = CATALOGO[n.modalidad][n.nivel]; if (!op.some(x => x.n === n.plan)) n.plan = op[0].n }
    const t = CATALOGO[n.modalidad][n.nivel].find(x => x.n === n.plan)
    if (t?.c) n.clases_mes = t.c
    setF(n)
  }
  const mon = moneda(f.modalidad)
  return <form className="panel subs" onSubmit={e => { e.preventDefault(); correr(supabase.from('profiles').update({ modalidad: f.modalidad, nivel: f.nivel, plan: f.plan || null, objetivo: f.objetivo || null, clases_mes: Number(f.clases_mes) || 12, vence: f.vence || null }).eq('id', p.id)) }}>
    <label>Modalidad<select value={f.modalidad} onChange={set('modalidad')}>{Object.entries(MODALIDADES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
    <label>Nivel<select value={f.nivel} onChange={set('nivel')}>{Object.entries(NIVELES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
    <label>{f.modalidad === 'presencial' ? 'Paquete' : 'Plan'}<select value={f.plan} onChange={set('plan')}><option value="">Sin plan</option>
      {opciones.map(x => <option key={x.n} value={x.n}>{x.n} · {dinero(x.p, mon)}{x.pen ? ' / ' + dinero(x.pen, 'PEN') : ''} al mes</option>)}</select></label>
    <label>Objetivo<select value={f.objetivo} onChange={set('objetivo')}><option value="">—</option>{OBJETIVOS.map(x => <option key={x}>{x}</option>)}</select></label>
    {f.modalidad === 'presencial' && <label>Clases por mes<input type="number" min="1" value={f.clases_mes} onChange={set('clases_mes')} /></label>}
    <label>Pagado hasta<input type="date" value={f.vence} onChange={set('vence')} /></label>
    <div className="bar"><button>Guardar</button></div>
    <Clave id={p.id} />
  </form>
}

function NuevoPago({ p, per, correr }) {
  const presencial = p.modalidad === 'presencial'
  const t = tarifa(p)
  const inicio = () => { const h = iso(hoy()); return p.vence && p.vence >= h ? sumarDias(p.vence, 1) : h }
  const precio = m => t ? (presencial ? t.p : m === 'PEN' ? t.pen : m === 'EUR' ? t.eur : t.p) : 0
  const calc = (desde, k, m) => { const d = DURACIONES.find(x => x.k === Number(k)) || DURACIONES[0]; return { hasta: masMeses(desde, d.k), monto: t ? Math.round(precio(m) * d.k * (1 - d.d) * 100) / 100 : '' } }
  const base = () => { const desde = inicio(), m = moneda(p.modalidad); return { desde, dur: 1, mon: m, ...calc(desde, 1, m), clases: p.clases_mes, arrastre: per?.quedan || 0, nota: '' } }
  const [abierto, setAbierto] = useState(false)
  const [f, setF] = useState(base)
  const set = k => e => {
    const v = e.target.value
    if (k === 'desde' && v) setF({ ...f, desde: v, hasta: masMeses(v, Number(f.dur)) })
    else if (k === 'dur') setF({ ...f, dur: Number(v), ...calc(f.desde, v, f.mon) })
    else if (k === 'mon') setF({ ...f, mon: v, ...calc(f.desde, f.dur, v) })
    else setF({ ...f, [k]: v })
  }
  if (!abierto) return <button className="mt" onClick={() => { setF(base()); setAbierto(true) }}>Registrar pago</button>
  const dur = DURACIONES.find(x => x.k === Number(f.dur))
  const mon = f.mon
  async function guardar(e) {
    e.preventDefault()
    const ok = await correr(
      supabase.from('pagos').insert({ alumno_id: p.id, desde: f.desde, hasta: f.hasta, monto: f.monto === '' ? null : Number(f.monto), moneda: mon,
        paquete: [p.plan, dur?.n].filter(Boolean).join(' · '),
        clases: presencial ? Number(f.clases) || 0 : null, arrastre: presencial ? Number(f.arrastre) || 0 : 0, nota: f.nota.trim() }),
      supabase.from('profiles').update({ vence: f.hasta }).eq('id', p.id))
    if (ok) setAbierto(false)
  }
  return <form className="up mt" onSubmit={guardar}>
    {!presencial && <label>Moneda<select value={f.mon} onChange={set('mon')}><option value="USD">Dólares (internacional)</option><option value="PEN">Soles (Perú)</option><option value="EUR">Euros (España)</option></select></label>}
    {!presencial && <label>Duración<select value={f.dur} onChange={set('dur')}>{DURACIONES.map(x => <option key={x.k} value={x.k}>{x.n}{x.d ? ` (−${x.d * 100}%)` : ''}{t ? ' · ' + dinero(precio(mon) * x.k * (1 - x.d), mon) : ''}</option>)}</select></label>}
    <label>Desde<input type="date" value={f.desde} onChange={set('desde')} required /></label>
    <label>Hasta<input type="date" value={f.hasta} onChange={set('hasta')} required /></label>
    <label>Monto ({mon === 'PEN' ? 'S/' : mon === 'EUR' ? '€' : '$'})<input type="number" min="0" step="0.01" value={f.monto} onChange={set('monto')} /></label>
    {presencial ? <label>Clases del mes<input type="number" min="0" value={f.clases} onChange={set('clases')} /></label> : <span />}
    {presencial && <label className="full">Clases pendientes que pasan del mes anterior<input type="number" min="0" value={f.arrastre} onChange={set('arrastre')} /></label>}
    <label className="full">Nota<input value={f.nota} onChange={set('nota')} placeholder="Ej.: Yape, transferencia" /></label>
    {!t && <p className="mute full">Elige el plan o paquete del alumno arriba para calcular el monto automáticamente.</p>}
    <div className="bar full"><button>Guardar pago</button><button type="button" className="g" onClick={() => setAbierto(false)}>Cancelar</button></div>
  </form>
}

function Asistencia({ id, asist, per, esCoach, correr }) {
  const [fecha, setFecha] = useState(iso(hoy()))
  const lista = per ? asist.filter(a => a.fecha >= per.pago.desde && a.fecha <= per.pago.hasta) : asist.slice(0, 12)
  return <div className="mt">
    {esCoach && <div className="bar"><input type="date" value={fecha} onChange={e => setFecha(e.target.value)} aria-label="Fecha de la clase" />
      <button onClick={() => correr(supabase.from('asistencias').insert({ alumno_id: id, fecha }))}>Marcar asistencia</button></div>}
    {lista.length > 0 && <div className="fechas">{lista.map(a => <span key={a.id} className="chip">✓ {corta(parse(a.fecha))}
      {esCoach && <button type="button" aria-label="Quitar" onClick={() => correr(supabase.from('asistencias').delete().eq('id', a.id))}>×</button>}</span>)}</div>}
  </div>
}

function Pausas({ p, pausas, esCoach, correr }) {
  const [f, setF] = useState({ desde: iso(hoy()), hasta: iso(hoy()), motivo: 'Viaje' })
  const set = k => e => setF({ ...f, [k]: e.target.value })
  const online = p.modalidad === 'online'
  async function agregar(e) {
    e.preventDefault()
    if (f.hasta < f.desde) return
    const n = dias(f.desde, f.hasta)
    const ok = await correr(
      supabase.from('pausas').insert({ alumno_id: p.id, ...f, motivo: f.motivo.trim() }),
      ...(online && p.vence ? [supabase.from('profiles').update({ vence: sumarDias(p.vence, n) }).eq('id', p.id)] : []))
    if (ok) setF({ ...f, motivo: 'Viaje' })
  }
  function quitar(x) {
    correr(supabase.from('pausas').delete().eq('id', x.id),
      ...(online && p.vence ? [supabase.from('profiles').update({ vence: sumarDias(p.vence, -dias(x.desde, x.hasta)) }).eq('id', p.id)] : []))
  }
  return <div className="panel">
    <h2>Pausas (viaje, enfermedad, lesión)</h2>
    <p className="mute">{online ? 'Los días en pausa se suman a su fecha de pago: no pierde días pagados.' : 'En presencial las clases que no usa ya pasan al siguiente pago; la pausa queda como registro.'}</p>
    {esCoach && <form className="up" onSubmit={agregar}>
      <label>Desde<input type="date" value={f.desde} onChange={set('desde')} required /></label>
      <label>Hasta<input type="date" value={f.hasta} onChange={set('hasta')} required /></label>
      <label className="full">Motivo<select value={['Viaje', 'Enfermedad', 'Lesión'].includes(f.motivo) ? f.motivo : 'Otro'} onChange={set('motivo')}>
        {['Viaje', 'Enfermedad', 'Lesión', 'Otro'].map(x => <option key={x}>{x}</option>)}</select></label>
      <div className="bar full"><button>Agregar pausa{online && f.hasta >= f.desde ? ` (+${dias(f.desde, f.hasta)} días)` : ''}</button></div>
    </form>}
    {pausas.map(x => <div key={x.id} className="hrow">
      <span><b>{corta(parse(x.desde))} – {corta(parse(x.hasta))}</b> · {dias(x.desde, x.hasta)} días</span><span className="mute">{x.motivo}</span>
      {esCoach && <button type="button" className="g sm danger" onClick={() => quitar(x)}>Quitar</button>}
    </div>)}
    {!pausas.length && <p className="mute">Sin pausas.</p>}
  </div>
}

function Clave({ id }) {
  const [abierto, setAbierto] = useState(false)
  const [clave, setClave] = useState('')
  const [msg, setMsg] = useState('')
  async function cambiar() {
    setMsg('')
    if (clave.length < 8) { setMsg('Mínimo 8 caracteres.'); return }
    const { data, error } = await supabase.functions.invoke('clave', { body: { user_id: id, password: clave } })
    const err = error ? (await error.context?.json?.().catch(() => null))?.error || error.message : data?.error
    setMsg(err || 'Contraseña cambiada. Pásasela a tu alumno.')
    if (!err) setClave('')
  }
  if (!abierto) return <button type="button" className="link full" onClick={() => setAbierto(true)}>Asignar nueva contraseña al alumno</button>
  return <div className="clave full">
    <label>Nueva contraseña para el alumno<input type="text" value={clave} onChange={e => setClave(e.target.value)} autoComplete="off" /></label>
    <div className="bar"><button type="button" onClick={cambiar}>Cambiar contraseña</button><button type="button" className="g" onClick={() => { setAbierto(false); setMsg('') }}>Cerrar</button></div>
    {msg && <p className="msg">{msg}</p>}
  </div>
}
