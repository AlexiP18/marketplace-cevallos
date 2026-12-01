## Implementation
- [x] 1.1 Medio de pago de cada taller en la revisión.
- [x] 1.2 «Editar» desplaza la página hasta el paso.
- [x] 1.3 Pagos por taller en acordeones; al terminar uno, se abre el siguiente.
- [x] 1.4 Cupón abierto desde el inicio.
- [x] 1.5 Aviso arriba a la derecha al reenviar un comprobante.
- [x] 1.6 Pruebas.

## Evidence
- **Pruebas:**
  - `tests/checkout/payment-accordion-ecomm167.test.mjs` (5);
  - ajustadas las de ECOMM-161 y ECOMM-164;
  - tienda 236/236.
- **Tipos y lint:** `tsc` y `eslint` sin errores.
- **Pendiente (manual):** en el navegador, pagar a un taller y comprobar que se abre el siguiente acordeón; reenviar un comprobante rechazado y ver el aviso.
