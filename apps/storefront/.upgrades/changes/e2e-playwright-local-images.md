---
type: patch
areas:
  - tooling
---

## Intent

ECOMM-188: la tienda tiene una suite E2E con Playwright (`e2e/`, `playwright.config.ts`) que corre contra un build de producción. En el stack local, la API sirve las fotos desde 127.0.0.1, y el optimizador de imágenes de Next las rechaza con 400 en modo producción. `STOREFRONT_ALLOW_LOCAL_IMAGES=1` habilita esa IP; solo lo define `e2e/run-local.mjs`.

## Invariants

- Sin `STOREFRONT_ALLOW_LOCAL_IMAGES`, `images.dangerouslyAllowLocalIP` sigue siendo `false` en producción y `true` en desarrollo.
- La suite navega como visitante: no inicia sesión, no agrega al carrito ni crea pedidos.

## Integration guidance

- Producción no debe definir `STOREFRONT_ALLOW_LOCAL_IMAGES`: sus fotos vienen del dominio público.
- Si cambian los textos de los recorridos («Medir mi pie», el aviso del carrito o el selector de idioma), actualiza `e2e/storefront.spec.ts`.
- Para otra URL (staging), define `E2E_BASE_URL` y, si `/dashboard` está en otro origen, `E2E_DASHBOARD_URL`, y ejecuta `npm run test:e2e -w storefront`.

## Verification

- `npm run build && npm run test:e2e` en la raíz: 4/4 pruebas.
- ESLint, tipos y `npm run upgrade:validate`.
