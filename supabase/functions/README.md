# Funciones de Supabase

- `registro`: crea la cuenta del alumno ya confirmada, sin enviar correos (sin límite de envíos). Publicada con verify_jwt = false.
- `clave`: el coach asigna una contraseña nueva a un alumno. Solo funciona si quien llama tiene rol `coach`.

El código publicado está en el proyecto de Supabase (Edge Functions).
