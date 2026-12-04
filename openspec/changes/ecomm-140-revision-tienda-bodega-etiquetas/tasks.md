## Implementation
- [x] 1.1 Favoritos por cuenta y limpieza de la lista compartida anterior (ECOMM-140).
- [x] 1.2 Características del par y cantidad en el carrito lateral (ECOMM-140).
- [x] 1.3 Mensajes de autenticación en español y un solo aviso por error (ECOMM-148).
- [x] 1.4 `warehousePendingWork` y modal de entrada con revisar, alistar y despachar (ECOMM-158).
- [x] 1.5 Alistamiento con cliente y fecha; modal de escaneo hasta completar el pedido (ECOMM-149).
- [x] 1.6 Fecha del despacho en «Despachados» (ECOMM-146).
- [x] 1.7 Editor de etiquetas con pestañas, acordeones, columnas plegables y aviso al guardar (ECOMM-168).
- [x] 1.8 Aviso en vivo del strike al GAD Cevallos y al cliente, con apelación (ECOMM-173).

## Evidencia
- [x] 2.1 Servidor: `node --test test/*.test.cjs` con las variables de CI, 530/530. `check-types` y `check-types:dashboard` sin errores propios.
- [x] 2.2 Tienda: `npm test` 256/256, `tsc --noEmit` y ESLint sin errores.
- [x] 2.3 `npm run build` del monorepo sin errores.
- [x] 2.4 Consultas SQL nuevas ejecutadas en solo lectura sobre la base de desarrollo; el esquema del servidor de desarrollo acepta las tres consultas nuevas (responde FORBIDDEN sin sesión).
- [x] 2.5 Inicio de sesión del dashboard con credenciales inválidas, con Playwright: un solo mensaje, en español.
- [ ] 2.6 Prueba manual con sesiones reales (pendiente, por la regla de no tocar cuentas de la base de desarrollo): favoritos con dos cuentas, carrito, modal de entrada con un pedido de PayPal, Alistamiento y escaneo, Despacho, editor de etiquetas y los dos avisos de strike.
