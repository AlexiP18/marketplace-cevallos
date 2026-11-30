## Implementation
- [x] 1.1 Aviso en vivo solo con compras activas.
- [x] 1.2 Etiquetas: propiedades arriba, sin saltos del lienzo y aviso de logo.
- [x] 1.3 Productos en las tarjetas de Pagos y despacho.
- [x] 1.4 Pruebas.

## Evidence
- **Pruebas:** `test/dashboard-ecomm158.test.cjs` (3 pruebas) y `test/label-template-strip.test.cjs` ajustada.
- **Tipos:** `tsc` del servidor y `check-types:dashboard` sin errores propios.
- **Pendiente (manual):** confirmar en el navegador que elegir un producto con muchas tallas ya no agranda el lienzo. La causa se dedujo del código: la tabla de cantidades mide 720 px o más.
