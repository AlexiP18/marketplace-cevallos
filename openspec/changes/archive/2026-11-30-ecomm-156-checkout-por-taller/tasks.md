## Implementation
- [x] 1.1 Resumen por taller con enlace.
- [x] 1.2 Envío mixto en el servidor, con la entrega propia del grupo según la cobertura.
- [x] 1.3 Paso 2 con aviso, partes y total.
- [x] 1.4 Paso 3 por taller y medio de cada taller en el paso 5.
- [x] 1.5 Pruebas.

## Evidence
- **Pruebas:**
  - `test/checkout-ecomm156.test.cjs` (4): agrupación, cotización y reparto mixtos, entrega propia del grupo y pedidos anteriores;
  - `tests/checkout/checkout-ecomm156.test.mjs` (3);
  - pruebas de ECOMM-92, 118, 123 y 138 ajustadas al nuevo comportamiento.
- **Tipos:** `tsc` del servidor y de la tienda sin errores.
- **Pendiente (manual):** un checkout real con tres talleres (dos con envío comunitario) y la reserva, para ver el envío comunitario registrado y el reparto.
