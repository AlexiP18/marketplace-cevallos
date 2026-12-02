## Why
ECOMM-176: https://linear.app/joel-penaloza/issue/ECOMM-176

Segunda parte de la auditoría:

- **Strikes manuales:** un taller podía bloquear a un cliente sumando strikes registrados a mano, igual que con los reportes (decisión del usuario).
- **B3:** las consultas públicas revelaban cuentas bancarias y números JNDA de los talleres.
- **N3:** el límite de intentos vivía en memoria.
- **B6:** los usos de los cupones se contaban recorriendo los pedidos con `LIKE`.
- **S9:** la CSP de la tienda no tenía `script-src`.

## What Changes
- **Un strike vigente por taller y cliente** (`assertNoActiveStrikeFromWorkshop`), en los reportes y en los strikes manuales.
- **Sin consultas públicas:** se quitan `sellerBankAccountAvailable` y `sellerJndaAvailable` y sus reglas de límite. La tienda marca el campo con el error del registro.
- **`RedisRateLimiter`:** usa un script Lua sobre sorted sets y, sin Redis, vuelve al límite en memoria.
- **`CouponService.usesByPromotion`:** cuenta los usos en una consulta agrupada.
- **CSP de producción:** `script-src 'self' 'unsafe-inline' https://*.paypal.com https://*.paypalobjects.com`.

## Impact
- **Contratos:** se quitan dos consultas de la Shop API, que solo usaba la tienda. Se agrega el campo `workshopStrikeActive` a `reputationOrderPreview`.
- **Sin migraciones.**
- **Fuera de este cambio:** la actualización a Vendure 3.8.2 (dependencias vulnerables).
