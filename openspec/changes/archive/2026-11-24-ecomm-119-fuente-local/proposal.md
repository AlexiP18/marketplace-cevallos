## Why
ECOMM-119: https://linear.app/joel-penaloza/issue/ECOMM-119

El 24/11, entre las 06:01 y las 06:16 UTC, el despliegue del merge de !72 (`a6837ac`, ECOMM-116) falló 3 veces seguidas.

- **Dónde:** en `next build` de la tienda, en la máquina de producción.
- **Error:** Turbopack no resuelve `@vercel/turbopack-next/internal/font/google/font` («next/font/google queries have exactly one entry»).
- **Qué fuente:** solo Plus Jakarta Sans, pesos 700 y 800. Inter y JetBrains Mono, que son fuentes variables, se descargan bien.
- **Por qué no es el código de !72:** no toca fuentes, el mismo build pasó a las 05:43 con !71 y el código de `main` compila en local.
- **Rollback:** el script volvió al código de !71.

## What Changes
- **Fuente:** `site/locale-layout.tsx` carga Plus Jakarta Sans con `next/font/local` desde `site/fonts/`.
  - Archivos: `woff2` de los pesos 700 y 800, subconjunto latino, los mismos que sirve Google Fonts.
  - Licencia: OFL 1.1 incluida.
- **Lo que no cambia:** la variable `--font-jakarta` y los pesos; Inter y JetBrains Mono siguen con `next/font/google`.
- **Prueba:** `tests/site/local-fonts.test.mjs`.

## Capabilities
Ninguna: cambio de entrega que conserva el aspecto y el comportamiento (`skip_specs: true`).

## Impact
- **Tienda:** el build deja de depender de Google Fonts para la fuente de títulos.
- **Despliegue:** desbloquea !72 (ya en `main`), !73 y !74.
