-- Academia Endurance · esquema de base de datos
-- Pega todo este archivo en Supabase > SQL Editor > New query y pulsa Run.

-- 1. Perfiles: uno por cada cuenta (coach o alumno)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  nombre text not null default '',
  pais text not null default '',
  rol text not null default 'alumno' check (rol in ('coach','alumno')),
  plan text check (plan in ('Running','Running + Fuerza','Completo')),
  objetivo text check (objetivo in ('5K','10K','21K','42K')),
  vence date,
  creado timestamptz not null default now()
);

-- 2. Sesiones del plan (las crea y edita el coach)
create table if not exists public.sesiones (
  id bigint generated always as identity primary key,
  alumno_id uuid not null references public.profiles(id) on delete cascade,
  fecha date not null,
  titulo text not null,
  calentamiento text not null default '',
  principal text not null default '',
  soltura text not null default '',
  km_plan numeric(6,2) check (km_plan >= 0),
  bloques jsonb not null default '[]'::jsonb,
  series_n int check (series_n > 0),
  series_m int check (series_m > 0),
  series_rec text,
  series_ritmo text,
  creado timestamptz not null default now()
);
create index if not exists sesiones_alumno_fecha on public.sesiones(alumno_id, fecha);

-- 3. Resultados (los registra el alumno, el coach responde)
create table if not exists public.resultados (
  id bigint generated always as identity primary key,
  sesion_id bigint not null unique references public.sesiones(id) on delete cascade,
  alumno_id uuid not null references public.profiles(id) on delete cascade,
  km numeric(6,2),
  tiempo text,
  parciales text[] not null default '{}',
  sensacion text check (sensacion in ('Muy bien','Bien','Normal','Cansado','Con molestia')),
  esfuerzo int check (esfuerzo between 1 and 10),
  comentario text not null default '',
  respuesta_coach text not null default '',
  creado timestamptz not null default now()
);

-- 3b. Marcas personales (PB)
create table if not exists public.marcas (
  id bigint generated always as identity primary key,
  alumno_id uuid not null references public.profiles(id) on delete cascade,
  distancia text not null,
  tiempo text not null,
  segundos int not null check (segundos > 0),
  fecha date,
  carrera text not null default '',
  creado timestamptz not null default now()
);

-- ¿Quien está conectado es coach?
create or replace function public.es_coach() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and rol = 'coach');
$$;

-- Al registrarse, se crea su perfil como alumno
create or replace function public.nuevo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, nombre, pais)
  values (new.id, new.email,
          coalesce(new.raw_user_meta_data->>'nombre',''),
          coalesce(new.raw_user_meta_data->>'pais',''));
  return new;
end $$;
drop trigger if exists al_registrarse on auth.users;
create trigger al_registrarse after insert on auth.users
  for each row execute function public.nuevo_usuario();

-- El alumno no puede cambiarse el rol, plan ni vencimiento; tampoco la respuesta del coach
create or replace function public.proteger_campos() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Sin usuario conectado (SQL Editor) o coach: se permite todo
  if auth.uid() is null or public.es_coach() then return new; end if;
  if tg_table_name = 'profiles' then
    new.rol := old.rol; new.plan := old.plan; new.objetivo := old.objetivo;
    new.vence := old.vence; new.email := old.email;
  elsif tg_table_name = 'resultados' then
    if tg_op = 'INSERT' then new.respuesta_coach := '';
    else new.respuesta_coach := old.respuesta_coach; end if;
  end if;
  return new;
end $$;
drop trigger if exists proteger_profiles on public.profiles;
create trigger proteger_profiles before update on public.profiles
  for each row execute function public.proteger_campos();
drop trigger if exists proteger_resultados on public.resultados;
create trigger proteger_resultados before insert or update on public.resultados
  for each row execute function public.proteger_campos();

-- Seguridad por filas: cada alumno ve solo lo suyo, el coach ve todo
alter table public.profiles enable row level security;
alter table public.sesiones enable row level security;
alter table public.resultados enable row level security;

drop policy if exists "ver perfil" on public.profiles;
create policy "ver perfil" on public.profiles for select
  using (id = auth.uid() or public.es_coach());
drop policy if exists "editar perfil" on public.profiles;
create policy "editar perfil" on public.profiles for update
  using (id = auth.uid() or public.es_coach());

drop policy if exists "ver sesiones" on public.sesiones;
create policy "ver sesiones" on public.sesiones for select
  using (alumno_id = auth.uid() or public.es_coach());
drop policy if exists "coach gestiona sesiones" on public.sesiones;
create policy "coach gestiona sesiones" on public.sesiones for all
  using (public.es_coach()) with check (public.es_coach());

drop policy if exists "ver resultados" on public.resultados;
create policy "ver resultados" on public.resultados for select
  using (alumno_id = auth.uid() or public.es_coach());
drop policy if exists "alumno registra" on public.resultados;
create policy "alumno registra" on public.resultados for insert
  with check (alumno_id = auth.uid()
    and exists (select 1 from public.sesiones s where s.id = sesion_id and s.alumno_id = auth.uid()));
drop policy if exists "editar resultados" on public.resultados;
create policy "editar resultados" on public.resultados for update
  using (alumno_id = auth.uid() or public.es_coach());
drop policy if exists "coach borra resultados" on public.resultados;
create policy "coach borra resultados" on public.resultados for delete
  using (public.es_coach());

alter table public.marcas enable row level security;
create policy "ver marcas" on public.marcas for select using (alumno_id = auth.uid() or public.es_coach());
create policy "crear marcas" on public.marcas for insert with check (alumno_id = auth.uid() or public.es_coach());
create policy "editar marcas" on public.marcas for update using (alumno_id = auth.uid() or public.es_coach());
create policy "borrar marcas" on public.marcas for delete using (alumno_id = auth.uid() or public.es_coach());
grant select, insert, update, delete on public.marcas to authenticated;
grant all on public.marcas to service_role;

-- Permisos de las tablas para usuarios conectados (las reglas de arriba filtran las filas)
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.sesiones to authenticated;
grant select, insert, update, delete on public.resultados to authenticated;
grant all on public.profiles, public.sesiones, public.resultados to service_role;

-- Las funciones internas no se pueden llamar desde fuera
revoke execute on function public.nuevo_usuario() from public, anon, authenticated;
revoke execute on function public.proteger_campos() from public, anon, authenticated;
revoke execute on function public.es_coach() from public, anon;
grant execute on function public.es_coach() to authenticated;

-- 5. Modalidad, pagos, pausas y asistencia presencial
alter table public.profiles add column if not exists modalidad text not null default 'online' check (modalidad in ('online','presencial'));
alter table public.profiles add column if not exists clases_mes int not null default 12 check (clases_mes > 0);

create table if not exists public.pagos (
  id bigint generated always as identity primary key,
  alumno_id uuid not null references public.profiles(id) on delete cascade,
  desde date not null,
  hasta date not null check (hasta >= desde),
  monto numeric(8,2),
  clases int check (clases >= 0),
  arrastre int not null default 0 check (arrastre >= 0),
  nota text not null default '',
  creado timestamptz not null default now()
);
create index if not exists pagos_alumno on public.pagos(alumno_id, desde);

create table if not exists public.pausas (
  id bigint generated always as identity primary key,
  alumno_id uuid not null references public.profiles(id) on delete cascade,
  desde date not null,
  hasta date not null check (hasta >= desde),
  motivo text not null default '',
  creado timestamptz not null default now()
);

create table if not exists public.asistencias (
  id bigint generated always as identity primary key,
  alumno_id uuid not null references public.profiles(id) on delete cascade,
  fecha date not null,
  creado timestamptz not null default now(),
  unique (alumno_id, fecha)
);

create or replace function public.proteger_campos() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.es_coach() then return new; end if;
  if tg_table_name = 'profiles' then
    new.rol := old.rol; new.plan := old.plan; new.objetivo := old.objetivo;
    new.vence := old.vence; new.email := old.email;
    new.modalidad := old.modalidad; new.clases_mes := old.clases_mes; new.nivel := old.nivel;
  elsif tg_table_name = 'resultados' then
    if tg_op = 'INSERT' then new.respuesta_coach := '';
    else new.respuesta_coach := old.respuesta_coach; end if;
  end if;
  return new;
end $$;
revoke execute on function public.proteger_campos() from public, anon, authenticated;

alter table public.pagos enable row level security;
alter table public.pausas enable row level security;
alter table public.asistencias enable row level security;
drop policy if exists "ver pagos" on public.pagos;
create policy "ver pagos" on public.pagos for select using (alumno_id = auth.uid() or public.es_coach());
drop policy if exists "coach pagos" on public.pagos;
create policy "coach pagos" on public.pagos for all using (public.es_coach()) with check (public.es_coach());
drop policy if exists "ver pausas" on public.pausas;
create policy "ver pausas" on public.pausas for select using (alumno_id = auth.uid() or public.es_coach());
drop policy if exists "coach pausas" on public.pausas;
create policy "coach pausas" on public.pausas for all using (public.es_coach()) with check (public.es_coach());
drop policy if exists "ver asistencias" on public.asistencias;
create policy "ver asistencias" on public.asistencias for select using (alumno_id = auth.uid() or public.es_coach());
drop policy if exists "coach asistencias" on public.asistencias;
create policy "coach asistencias" on public.asistencias for all using (public.es_coach()) with check (public.es_coach());
grant select, insert, update, delete on public.pagos, public.pausas, public.asistencias to authenticated;
grant all on public.pagos, public.pausas, public.asistencias to service_role;

-- 6. Niveles (amateur / alto rendimiento) y paquetes
alter table public.profiles drop constraint if exists profiles_plan_check;
alter table public.profiles add column if not exists nivel text not null default 'amateur' check (nivel in ('amateur','alto'));
alter table public.pagos add column if not exists moneda text not null default 'USD' check (moneda in ('USD','PEN','EUR'));
alter table public.pagos add column if not exists paquete text not null default '';
-- (proteger_campos también bloquea nivel para el alumno: new.nivel := old.nivel)

-- 4. Hazte coach: después de registrarte en la plataforma con tu correo,
--    cambia el correo de abajo por el tuyo y ejecuta solo esta línea.
-- update public.profiles set rol = 'coach' where email = 'TU-CORREO@ejemplo.com';
