import { useState } from 'react'
import { supabase } from './supabase.js'

export default function Login({ modo: inicial = 'entrar', alTerminar }) {
  const [modo, setModo] = useState(inicial)
  const [f, setF] = useState({ email: '', pass: '', nombre: '', pais: '' })
  const [msg, setMsg] = useState('')
  const [cargando, setCargando] = useState(false)
  const set = k => e => setF({ ...f, [k]: e.target.value })

  async function enviar(e) {
    e.preventDefault(); setMsg(''); setCargando(true)
    let r
    if (modo === 'entrar') r = await supabase.auth.signInWithPassword({ email: f.email, password: f.pass })
    if (modo === 'registro') {
      r = await supabase.auth.signUp({ email: f.email, password: f.pass, options: { data: { nombre: f.nombre, pais: f.pais }, emailRedirectTo: location.origin } })
      if (!r.error && !r.data.session) setMsg('Te enviamos un correo para confirmar tu cuenta. Ábrelo y luego entra aquí.')
    }
    if (modo === 'olvido') {
      r = await supabase.auth.resetPasswordForEmail(f.email, { redirectTo: location.origin })
      if (!r.error) setMsg('Si el correo existe, te llegará un enlace para crear una nueva contraseña.')
    }
    if (modo === 'nueva') {
      r = await supabase.auth.updateUser({ password: f.pass })
      if (!r.error) { setMsg('Contraseña actualizada.'); alTerminar && alTerminar() }
    }
    if (r?.error) setMsg(traducir(r.error.message))
    setCargando(false)
  }

  const titulos = { entrar: 'Entra a tu cuenta', registro: 'Crea tu cuenta', olvido: 'Recupera tu contraseña', nueva: 'Nueva contraseña' }
  return <form className="panel login" onSubmit={enviar}>
    <h1>{titulos[modo]}</h1>
    {modo === 'registro' && <>
      <label>Nombre y apellido<input required value={f.nombre} onChange={set('nombre')} autoComplete="name" /></label>
      <label>País<input required value={f.pais} onChange={set('pais')} autoComplete="country-name" /></label>
    </>}
    {modo !== 'nueva' && <label>Correo<input type="email" required value={f.email} onChange={set('email')} autoComplete="email" /></label>}
    {modo !== 'olvido' && <label>Contraseña<input type="password" required minLength={8} value={f.pass} onChange={set('pass')} autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'} /></label>}
    <button disabled={cargando}>{cargando ? 'Un momento…' : { entrar: 'Entrar', registro: 'Crear cuenta', olvido: 'Enviar enlace', nueva: 'Guardar contraseña' }[modo]}</button>
    {msg && <p className="msg">{msg}</p>}
    {modo !== 'nueva' && <div className="links">
      {modo !== 'entrar' && <button type="button" className="link" onClick={() => setModo('entrar')}>Ya tengo cuenta</button>}
      {modo !== 'registro' && <button type="button" className="link" onClick={() => setModo('registro')}>Crear cuenta nueva</button>}
      {modo !== 'olvido' && <button type="button" className="link" onClick={() => setModo('olvido')}>Olvidé mi contraseña</button>}
    </div>}
  </form>
}

function traducir(m) {
  if (/Invalid login/i.test(m)) return 'Correo o contraseña incorrectos.'
  if (/Email not confirmed/i.test(m)) return 'Primero confirma tu correo con el enlace que te enviamos.'
  if (/already registered/i.test(m)) return 'Ese correo ya tiene cuenta. Entra o recupera tu contraseña.'
  if (/rate limit/i.test(m)) return 'Se enviaron demasiados correos en poco tiempo. Espera una hora e inténtalo de nuevo.'
  if (/at least/i.test(m)) return 'La contraseña debe tener al menos 8 caracteres.'
  return m
}
