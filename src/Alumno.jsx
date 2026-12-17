import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { PLANES, OBJETIVOS, PRECIOS, SENSACIONES, DIAS, estado, iso, parse, hoy, sumar, lunes, corta, seg, seriesTxt } from './util.js'

export default function Alumno({ id, esCoach, onVolver }) {
  const [p, setP] = useState(null)
  const [semana, setSemana] = useState(() => lunes(hoy()))
  const [ses, setSes] = useState([])
  const [res, setRes] = useState({})
  const [km, setKm] = useState([])
  const [editando, setEditando] = useState(null)   // {fecha} o sesión
  const [registrando, setRegistrando] = useState(null)
  const [error, setError] = useState('')

  const fin = sumar(semana, 6)
  async function cargar() {
    const [{ data: perfil }, { data: s }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', id).single(),
      supabase.from('sesiones').select('*').eq('alumno_id', id).gte('fecha', iso(semana)).lte('fecha', iso(fin)).order('fecha').order('id')
    ])
    setP(perfil); setSes(s || [])
    const ids = (s || []).map(x => x.id)
    const { data: r } = ids.length ? await supabase.from('resultados').select('*').in('sesion_id', ids) : { data: [] }
    setRes(Object.fromEntries((r || []).map(x => [x.sesion_id, x])))
    const desde = sumar(lunes(hoy()), -49)
    const { data: k } = await supabase.from('resultados').select('km, sesiones!inner(fecha)').eq('alumno_id', id).gte('sesiones.fecha', iso(desde))
    const { data: pl } = await supabase.from('sesiones').select('fecha, km_plan').eq('alumno_id', id).gte('fecha', iso(desde)).lte('fecha', iso(sumar(desde, 55)))
    const semanas = Array.from({ length: 8 }, (_, i) => ({ l: corta(sumar(desde, i * 7)), k: 0, p: 0 }))
    const idx = f => Math.floor((parse(f) - desde) / (7 * 864e5))
    ;(k || []).forEach(x => { const i = idx(x.sesiones.fecha); if (semanas[i]) semanas[i].k += Number(x.km) || 0 })
    ;(pl || []).forEach(x => { const i = idx(x.fecha); if (semanas[i]) semanas[i].p += Number(x.km_plan) || 0 })
    setKm(semanas)
  }
  useEffect(() => { cargar() }, [id, semana])

  async function hacer(promesa) {
    setError('')
    const { error } = await promesa
    if (error) { setError(error.message); return false }
    await cargar(); return true
  }

  if (!p) return <p>Cargando…</p>
  const est = estado(p)
  const mx = Math.max(1, ...km.map(x => Math.max(x.k, x.p)))
  const kmPlan = ses.reduce((t, x) => t + (Number(x.km_plan) || 0), 0)
  const kmHecho = ses.reduce((t, x) => t + (Number(res[x.id]?.km) || 0), 0)
  const f1 = n => Number.isInteger(n) ? n : n.toFixed(1)
  const hechas = ses.filter(s => res[s.id]).length

  async function copiarAnterior() {
    const { data } = await supabase.from('sesiones').select('*').eq('alumno_id', id).gte('fecha', iso(sumar(semana, -7))).lte('fecha', iso(sumar(semana, -1)))
    if (!data?.length) { setError('La semana anterior no tiene sesiones.'); return }
    await hacer(supabase.from('sesiones').insert(data.map(({ id: _, creado, fecha, ...r }) => ({ ...r, fecha: iso(sumar(parse(fecha), 7)) }))))
  }

  return <>
    <div className="head">
      <div className="av">{(p.nombre || p.email)[0].toUpperCase()}</div>
      <div><h1>{p.nombre || p.email}</h1><p>{p.plan || 'Sin plan'} · Objetivo {p.objetivo || '—'} · {p.pais}</p></div>
      {esCoach && <button className="g back" onClick={onVolver}>← Volver al panel</button>}
    </div>

    {esCoach && <Suscripcion p={p} hacer={hacer} />}

    <div className="stats">
      <div><b>{f1(kmHecho)} / {f1(kmPlan)} km</b><span>Semana del {corta(semana)}: realizado / planificado</span></div>
      <div><b>{km.reduce((s, x) => s + x.k, 0).toFixed(1)} km</b><span>Últimas 8 semanas</span></div>
      <div><b><span className={`pill p-${est.k}`}>{est.txt}</span></b><span>{p.vence ? 'Vence ' + corta(parse(p.vence)) : 'Sin fecha de pago'}</span></div>
    </div>
    {error && <p className="err">{error}</p>}

    <div className="g2">
      <div className="panel">
        <div className="wk">
          <button className="g sm" onClick={() => setSemana(sumar(semana, -7))} aria-label="Semana anterior">←</button>
          <h2>Semana del {corta(semana)} al {corta(fin)}</h2>
          <button className="g sm" onClick={() => setSemana(sumar(semana, 7))} aria-label="Semana siguiente">→</button>
        </div>
        <p className="sample">{hechas} de {ses.length} sesiones registradas · <b className="tot">Total: {f1(kmPlan)} km planificados · {f1(kmHecho)} km realizados</b></p>
        {esCoach && <div className="bar"><button className="g sm" onClick={copiarAnterior}>Copiar semana anterior</button></div>}
        {DIAS.map((d, i) => {
          const fecha = iso(sumar(semana, i))
          const delDia = ses.filter(s => s.fecha === fecha)
          return <div key={fecha} className="dia">
            <div className="d">{d}<small>{corta(sumar(semana, i))}</small></div>
            <div>
              {delDia.map(s => editando?.id === s.id
                ? <Editor key={s.id} s={s} cerrar={() => setEditando(null)} hacer={hacer} />
                : <Sesion key={s.id} s={s} r={res[s.id]} esCoach={esCoach} nombre={(p.nombre || '').split(' ')[0]}
                    editar={() => setEditando(s)} registrar={() => setRegistrando(s)} hacer={hacer} />)}
              {registrando && delDia.some(s => s.id === registrando.id) &&
                <Registro s={registrando} r={res[registrando.id]} alumno={id} cerrar={() => setRegistrando(null)} hacer={hacer} />}
              {editando?.nueva === fecha && <Editor s={{ fecha, alumno_id: id }} cerrar={() => setEditando(null)} hacer={hacer} />}
              {!delDia.length && editando?.nueva !== fecha && <span className="mute">Descanso</span>}
              {esCoach && editando?.nueva !== fecha && <button className="link" onClick={() => setEditando({ nueva: fecha })}>+ Agregar sesión</button>}
            </div>
          </div>
        })}
      </div>
      <div>
        <div className="panel"><h2>Kilometraje semanal</h2>
          <div className="km">{km.map((w, i) => <div key={i}><em>{Math.round(w.k)}<small>/{Math.round(w.p)}</small></em><span className="bars"><i className="plan" style={{ height: (w.p / mx * 100) + '%' }} /><i style={{ height: (w.k / mx * 100) + '%' }} /></span>{w.l}</div>)}</div>
          <p className="sample">Barra gris: km planificados. Barra naranja: km realizados.</p>
        </div>
        {ses.filter(s => s.series_n).map(s => <Series key={s.id} s={s} r={res[s.id]} />)}
      </div>
    </div>
  </>
}

function Suscripcion({ p, hacer }) {
  const [f, setF] = useState({ plan: p.plan || '', objetivo: p.objetivo || '', vence: p.vence || '' })
  const renovar = () => {
    const base = f.vence && parse(f.vence) > hoy() ? parse(f.vence) : hoy()
    const n = new Date(base); n.setMonth(n.getMonth() + 1)
    setF({ ...f, vence: iso(n) })
  }
  return <form className="panel subs" onSubmit={e => { e.preventDefault(); hacer(supabase.from('profiles').update({ plan: f.plan || null, objetivo: f.objetivo || null, vence: f.vence || null }).eq('id', p.id)) }}>
    <label>Plan<select value={f.plan} onChange={e => setF({ ...f, plan: e.target.value })}><option value="">Sin plan</option>{PLANES.map(x => <option key={x} value={x}>{x} · ${PRECIOS[x]}</option>)}</select></label>
    <label>Objetivo<select value={f.objetivo} onChange={e => setF({ ...f, objetivo: e.target.value })}><option value="">—</option>{OBJETIVOS.map(x => <option key={x}>{x}</option>)}</select></label>
    <label>Pagado hasta<input type="date" value={f.vence} onChange={e => setF({ ...f, vence: e.target.value })} /></label>
    <div className="bar"><button type="button" className="g" onClick={renovar}>+1 mes</button><button>Guardar</button></div>
    <Clave id={p.id} />
  </form>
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

function Sesion({ s, r, esCoach, nombre, editar, registrar, hacer }) {
  const [resp, setResp] = useState('')
  const principal = [seriesTxt(s), s.principal].filter(Boolean).join(' · ')
  return <div className="ses">
    <div className="ses-h"><b>{s.titulo}{s.km_plan ? <span className="kmp"> · {Number(s.km_plan)} km</span> : null}</b>
      {esCoach ? <button className="g sm" onClick={editar}>Editar</button>
        : <button className={r ? 'g sm' : 'sm'} onClick={registrar}>{r ? 'Editar registro' : 'Registrar'}</button>}
    </div>
    {s.calentamiento && <small><b>Calentamiento:</b> {s.calentamiento}</small>}
    {principal && <small><b>Principal:</b> {principal}</small>}
    {s.soltura && <small><b>Soltura:</b> {s.soltura}</small>}
    {r ? <div className="log">
      <span className="done">✓ Hecho</span> {[r.km && r.km + ' km', r.tiempo, r.parciales?.length && 'parciales ' + r.parciales.join(', ')].filter(Boolean).join(' · ')}
      <br /><b>Sensación:</b> {r.sensacion || '—'} · esfuerzo {r.esfuerzo || '—'}/10
      {r.comentario && <><br /><b>{nombre || 'Alumno'}:</b> “{r.comentario}”</>}
      {r.respuesta_coach && <><br /><b>Coach:</b> “{r.respuesta_coach}”</>}
      {esCoach && <form className="rp" onSubmit={async e => { e.preventDefault(); if (resp.trim() && await hacer(supabase.from('resultados').update({ respuesta_coach: resp.trim() }).eq('id', r.id))) setResp('') }}>
        <input placeholder="Responder al alumno" aria-label="Respuesta del coach" value={resp} onChange={e => setResp(e.target.value)} /><button className="sm">Enviar</button>
      </form>}
    </div> : !esCoach ? null : <small className="mute">Pendiente</small>}
  </div>
}

function Editor({ s, cerrar, hacer }) {
  const [f, setF] = useState({
    titulo: s.titulo || '', km_plan: s.km_plan ?? '', calentamiento: s.calentamiento ?? 'Calentamiento dinámico 10 min', principal: s.principal || '', soltura: s.soltura ?? 'Trote suave + estiramiento',
    series: Boolean(s.series_n), series_n: s.series_n || 6, series_m: s.series_m || 1000, series_rec: s.series_rec || '2 min trote', series_ritmo: s.series_ritmo || '4:40'
  })
  const set = k => e => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  async function guardar(e) {
    e.preventDefault()
    const { series, ...d } = f
    const fila = { ...d, km_plan: d.km_plan === '' ? null : Number(String(d.km_plan).replace(',', '.')) || 0, series_n: series ? Number(d.series_n) || 1 : null, series_m: series ? Number(d.series_m) || 400 : null, series_rec: series ? d.series_rec : null, series_ritmo: series ? d.series_ritmo : null }
    const ok = await hacer(s.id ? supabase.from('sesiones').update(fila).eq('id', s.id) : supabase.from('sesiones').insert({ ...fila, fecha: s.fecha, alumno_id: s.alumno_id }))
    if (ok) cerrar()
  }
  return <form className="ed" onSubmit={guardar}>
    <div className="eg2"><label>Sesión<input required value={f.titulo} onChange={set('titulo')} placeholder="Ej.: Series largas" /></label>
    <label>Km planificados (total)<input inputMode="decimal" value={f.km_plan} onChange={set('km_plan')} placeholder="10" /></label></div>
    <label>Calentamiento<input value={f.calentamiento} onChange={set('calentamiento')} /></label>
    <label>Parte principal (detalle)<input value={f.principal} onChange={set('principal')} /></label>
    <label>Soltura<input value={f.soltura} onChange={set('soltura')} /></label>
    <label className="chk"><input type="checkbox" checked={f.series} onChange={set('series')} /> Es una sesión de series</label>
    {f.series && <div className="eg4">
      <label>Repeticiones<input inputMode="numeric" value={f.series_n} onChange={set('series_n')} /></label>
      <label>Metros<input inputMode="numeric" value={f.series_m} onChange={set('series_m')} /></label>
      <label>Recuperación<input value={f.series_rec} onChange={set('series_rec')} /></label>
      <label>Ritmo /km<input value={f.series_ritmo} onChange={set('series_ritmo')} /></label>
    </div>}
    <div className="bar"><button>Guardar</button><button type="button" className="g" onClick={cerrar}>Cancelar</button>
      {s.id && <button type="button" className="g danger" onClick={async () => { if (await hacer(supabase.from('sesiones').delete().eq('id', s.id))) cerrar() }}>Borrar sesión</button>}</div>
  </form>
}

function Registro({ s, r, alumno, cerrar, hacer }) {
  const [f, setF] = useState({ km: r?.km ?? '', tiempo: r?.tiempo || '', parciales: (r?.parciales || []).join(', '), sensacion: r?.sensacion || 'Bien', esfuerzo: r?.esfuerzo || 6, comentario: r?.comentario || '' })
  const set = k => e => setF({ ...f, [k]: e.target.value })
  async function guardar(e) {
    e.preventDefault()
    const fila = {
      sesion_id: s.id, alumno_id: alumno, km: f.km === '' ? null : Number(String(f.km).replace(',', '.')), tiempo: f.tiempo.trim(),
      parciales: s.series_n ? f.parciales.split(',').map(x => x.trim()).filter(x => /^\d+:\d{1,2}$/.test(x)) : [],
      sensacion: f.sensacion, esfuerzo: Number(f.esfuerzo), comentario: f.comentario.trim()
    }
    if (await hacer(r ? supabase.from('resultados').update(fila).eq('id', r.id) : supabase.from('resultados').insert(fila))) cerrar()
  }
  return <form className="up" onSubmit={guardar}>
    <h3 className="full">Registrar: {s.titulo}</h3>
    <label>Km<input inputMode="decimal" value={f.km} onChange={set('km')} placeholder="8" /></label>
    <label>Tiempo total<input value={f.tiempo} onChange={set('tiempo')} placeholder="45:30" /></label>
    {s.series_n ? <label className="full">Parciales de cada serie (min:seg por km, separados por coma)<input value={f.parciales} onChange={set('parciales')} placeholder="4:42, 4:38, 4:35" /></label> : null}
    <label>¿Cómo te sentiste?<select value={f.sensacion} onChange={set('sensacion')}>{SENSACIONES.map(x => <option key={x}>{x}</option>)}</select></label>
    <label>Esfuerzo (1 a 10)<select value={f.esfuerzo} onChange={set('esfuerzo')}>{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => <option key={n}>{n}</option>)}</select></label>
    <label className="full">Comentario para tu coach<textarea rows={3} value={f.comentario} onChange={set('comentario')} placeholder="Ej.: me costó la última serie, sentí la pantorrilla cargada" /></label>
    <div className="bar full"><button>Guardar</button><button type="button" className="g" onClick={cerrar}>Cancelar</button></div>
  </form>
}

function Series({ s, r }) {
  const sp = r?.parciales || []
  const v = sp.map(seg), rapido = Math.min(...v), lento = Math.max(...v)
  return <div className="panel mt">
    <h2>{s.titulo}: {s.series_n} × {s.series_m} m</h2>
    <p className="sample">{DIAS[(parse(s.fecha).getDay() + 6) % 7]} · objetivo {s.series_ritmo}/km</p>
    {sp.length ? sp.map((x, i) => <div className="rep" key={i}><span>Rep {i + 1}</span>
      <div className="t"><i style={{ width: (lento === rapido ? 80 : 40 + (lento - seg(x)) / (lento - rapido) * 60) + '%', background: seg(x) <= seg(s.series_ritmo) ? 'var(--or)' : undefined }} /></div><b>{x}</b></div>)
      : <p className="mute">Aún sin parciales registrados.</p>}
    {sp.length > 0 && <p className="sample">En naranja, las repeticiones al ritmo objetivo o más rápido.</p>}
  </div>
}
