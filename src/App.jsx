import { useEffect, useState } from 'react'
import { supabase, configurado } from './supabase.js'
import Login from './Login.jsx'
import Coach from './Coach.jsx'
import Alumno from './Alumno.jsx'

export default function App() {
  const [sesion, setSesion] = useState(undefined)
  const [perfil, setPerfil] = useState(null)
  const [recuperando, setRecuperando] = useState(false)

  useEffect(() => {
    if (!configurado) return
    supabase.auth.getSession().then(({ data }) => setSesion(data.session))
    const { data } = supabase.auth.onAuthStateChange((ev, s) => {
      if (ev === 'PASSWORD_RECOVERY') setRecuperando(true)
      setSesion(s)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!sesion) { setPerfil(null); return }
    supabase.from('profiles').select('*').eq('id', sesion.user.id).single()
      .then(({ data }) => setPerfil(data))
  }, [sesion])

  if (!configurado) return <Shell><div className="panel"><h2>Falta configurar Supabase</h2><p>Crea el archivo <code>.env.local</code> con los datos de <code>.env.example</code>, o agrega esas variables en Vercel.</p></div></Shell>
  if (sesion === undefined) return <Shell><p>Cargando…</p></Shell>
  if (recuperando) return <Shell><Login modo="nueva" alTerminar={() => setRecuperando(false)} /></Shell>
  if (!sesion) return <Shell><Login /></Shell>
  if (!perfil) return <Shell><p>Cargando tu perfil…</p></Shell>

  const salir = <button className="g sm" onClick={() => supabase.auth.signOut()}>Salir</button>
  return <Shell usuario={perfil.nombre || perfil.email} salir={salir}>
    {perfil.rol === 'coach' ? <Coach /> : <Alumno id={perfil.id} esCoach={false} />}
  </Shell>
}

function Shell({ children, usuario, salir }) {
  return <>
    <div className="top"><div className="w">
      <b>ACADEMIA <span>ENDURANCE</span></b>
      {usuario && <div className="role"><span>{usuario}</span>{salir}</div>}
    </div></div>
    <main><div className="w">{children}</div></main>
  </>
}
