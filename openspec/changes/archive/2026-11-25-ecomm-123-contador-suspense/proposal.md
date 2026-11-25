## Why
ECOMM-123: https://linear.app/joel-penaloza/issue/ECOMM-123

El despliegue de !79 falló al compilar la tienda en el servidor. `GlobalReservationTimer`, montado en el layout, usa `usePathname()` fuera de `<Suspense>`, y con `cacheComponents` eso bloquea el prerender de `/[locale]/collection/[slug]` («Next.js encountered URL data `usePathname()` in a Client Component outside of `<Suspense>`»). El despliegue recuperó el código anterior.

## What Changes
- `<GlobalReservationTimer/>` va dentro de `<Suspense fallback={null}>` en `site/locale-layout.tsx`.
- La prueba de `bank-transfer` lo exige.

No cambia comportamiento (`skip_specs: true`).
