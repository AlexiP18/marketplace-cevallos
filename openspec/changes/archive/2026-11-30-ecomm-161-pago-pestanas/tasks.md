## Implementation
- [x] 1.1 Estado del pago por taller y pestaña inicial.
- [x] 1.2 Pestañas con badge y ayuda; cupón junto al importe.
- [x] 1.3 Pruebas.

## Evidence
- **Pruebas:** `tests/checkout/payment-tabs-ecomm161.test.mjs` (3).
- **Tipos:** `tsc` de la tienda sin errores.
- **Pendiente (manual):** paso 5 en el navegador con tres talleres:
  - moverse entre pestañas con el teclado;
  - comprobar que se conserva un comprobante a medias;
  - ver el tooltip de cada estado.
