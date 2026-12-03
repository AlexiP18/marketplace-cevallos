## Implementation
- [x] 1.1 Disponibilidad al momento en la ficha.
- [x] 1.2 Error de stock insuficiente traducido y ficha recargada.
- [x] 1.3 Pruebas.

## Evidence
- **Diagnóstico (solo lectura):** la variante 323 tiene 1 par en `P-A01`, asignado al pedido 39K6NJ4KB3Q5GM3R; la Shop API responde `OUT_OF_STOCK`.
- **Pruebas:** `apps/storefront/tests/account/ecomm170-173.test.mjs`.
- **Pendiente (manual):** abrir la ficha tras reservar el último par en otra sesión.
