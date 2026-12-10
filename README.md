# Lienzo Vivo

Un lienzo de 64×64 compartido en tiempo real: escanea el QR, elige un color y pinta un píxel cada 3 segundos junto a toda la sala.

Hecho en 90 minutos para Supabase Builder Day.

## Cómo usa Supabase

- **Database**: tabla `pixels` (una fila por casilla) y `stats` con el contador global.
- **Función RPC `paint_pixel`** (`security definer`): valida coordenadas y paleta, y aplica un cooldown de 3 s por cliente en la tabla `painters`.
- **RLS**: el público solo puede leer; toda escritura pasa por la función.
- **Realtime – Postgres Changes**: cada píxel pintado aparece al instante en todas las pantallas.
- **Realtime – Presence**: contador de personas conectadas en vivo.
- **Realtime – Broadcast**: cursores en vivo de cada participante, con su nombre y color (≈20 actualizaciones/s, sin tocar la base de datos).

## Modo proyector

Añade `?tv` a la URL (o pulsa «Proyector») para ver el lienzo a pantalla grande con un QR enorme.

## Stack

HTML + CSS + JS sin build, `@supabase/supabase-js` desde CDN, desplegado en Vercel.
