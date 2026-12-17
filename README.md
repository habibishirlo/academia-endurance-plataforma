# Academia Endurance · Plataforma

Plataforma de coaching de running: cada alumno entra con su correo y contraseña y ve **solo su página** (plan semanal, registro de resultados, sensaciones, kilometraje y series). El coach ve **todo**: matriculados, pagados, por vencer, vencidos y pendientes, y edita los planes de cada alumno.

Hecha con React + Vite, Supabase (cuentas y base de datos) y Vercel (publicación).

## Estado actual
- Base de datos: proyecto de Supabase `kvxaavbnbzjdsjqykivp`, con el esquema de `supabase/schema.sql` ya aplicado.
- Publicación: proyecto de Vercel `endurance-plataforma`, enlazado a este repositorio. Cada cambio en `main` se publica solo.

## Puesta en marcha (una sola vez)

### 1. Supabase
1. Entra a [supabase.com](https://supabase.com) y crea un proyecto nuevo (región sugerida: São Paulo).
2. Ve a **SQL Editor → New query**, pega todo el archivo [`supabase/schema.sql`](supabase/schema.sql) y pulsa **Run**.
3. Ve a **Authentication → URL Configuration** y en **Site URL** pon la dirección de tu plataforma (la de Vercel, paso 2).
4. Ve a **Project Settings → API** y copia **Project URL** y la clave **anon public**.

### 2. Vercel
1. Entra a [vercel.com](https://vercel.com) con tu cuenta de GitHub y pulsa **Add New → Project**.
2. Importa el repositorio `academia-endurance-plataforma`.
3. En **Environment Variables** agrega:
   - `VITE_SUPABASE_URL` = tu Project URL
   - `VITE_SUPABASE_ANON_KEY` = tu clave anon public
4. Pulsa **Deploy**. Vercel te da una dirección tipo `academia-endurance-plataforma.vercel.app`.

### 3. Hazte coach
1. Abre tu plataforma y crea tu cuenta con tu correo.
2. En Supabase, **SQL Editor**, ejecuta (con tu correo):
   ```sql
   update public.profiles set rol = 'coach' where email = 'TU-CORREO@ejemplo.com';
   ```
3. Sal y vuelve a entrar: verás el panel del coach.

## Uso diario
- **Alumno nuevo:** se registra en la plataforma. Aparece como *Pendiente de pago*. Cuando paga, abres su página, eliges plan y objetivo, pulsas **+1 mes** y **Guardar**.
- **Plan semanal:** en la página del alumno, **+ Agregar sesión** en cada día (calentamiento, principal, soltura y, si es de series, repeticiones, metros, recuperación y ritmo). **Copiar semana anterior** repite la semana y luego ajustas.
- **Resultados:** el alumno registra km, tiempo, parciales, cómo se sintió, esfuerzo y comentario. Tú respondes debajo.

## Seguridad
Las reglas de la base de datos (Row Level Security) hacen que cada alumno solo pueda leer y escribir sus propios datos, y que no pueda cambiarse plan, vencimiento ni rol. Solo las cuentas con rol `coach` ven a todos.

## Desarrollo local
```bash
cp .env.example .env.local   # y pega tus datos de Supabase
npm install
npm run dev
```
