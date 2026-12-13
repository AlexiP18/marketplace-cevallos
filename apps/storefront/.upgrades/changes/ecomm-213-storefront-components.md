---
type: minor
areas:
  - account
  - authentication
  - checkout
  - orders
  - reviews
  - support
  - site
---

## Intent

ECOMM-213: llevar doce diseños de 21st.dev y devl.dev a la tienda: pie, portada, recibo, medidor de contraseña, estrellas, avisos del comprador, carrito lateral, preguntas frecuentes, 404, registro, sello de estado y sobre.

## Invariants

- Los montos, los estados y los límites de contraseña (8 a 72) siguen siendo los del servidor; el medidor solo orienta.
- Los avisos se calculan en `features/account/buyer-notices.mjs` con consultas que ya existían; no hay tabla ni API nueva. Lo descartado vive en `localStorage`, por cliente.
- El ID de un aviso incluye su estado: al avanzar el pedido aparece uno nuevo.
- Ningún texto de ejemplo, testimonio ni métrica de los diseños de referencia llegó a la tienda.

## Integration guidance

- `InkStamp` necesita un `StampSurface` alrededor solo si la superficie debe moverse con el golpe. `stampKey` decide cuándo se vuelve a sellar.
- Usar `useCalmMotion` (`src/lib`) en componentes que el servidor dibuja: `useReducedMotion` de `motion` puede no coincidir en el primer dibujo.
- Usar `useHydrated` (`src/lib`) antes de leer en el primer dibujo una consulta que el encabezado pudo dejar en caché.
- Una contraseña nueva usa `NewPasswordInput`; una contraseña existente sigue con el campo anterior.
- `--success`, `--warning` e `--info` son colores de texto e íconos sobre `--card` y `--background`.

## Verification

- `tests/**/*ecomm213*.test.mjs`.
- En el navegador con sesión: abrir la campana y descartar un aviso; `/es/workshop` sugiere los talleres; buscar «ENVIO» en la ayuda; escribir «Ecuador2024» en el registro; abrir el checkout a 280 y 390 px.
