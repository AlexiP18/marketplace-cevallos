## Implementation
- [x] 1.1 Iconos en «Ingresar» y en el menú de la cuenta.
- [x] 1.2 Avance de cada taller en una fila bajo el título y la fecha.
- [x] 1.3 Envío con su costo y la promoción; talleres como enlaces.
- [x] 1.4 Texto de «Pago confirmado» y plazos ocultos tras el despacho (`orderState`).
- [x] 1.5 Pruebas.

## Evidence
- **Pruebas:**
  - `tests/account/order-header-ecomm166.test.mjs` (4);
  - ajustadas las de ECOMM-143 y ECOMM-155;
  - tienda 231/231;
  - servidor 455/455.
- **Tipos:** `tsc` de la tienda y del servidor sin errores.
- **Dato de desarrollo:** el pedido `9MABH9QSB232MHUV` tiene $12,35 de envío descontados por la promoción 2. Su cabecera mostraba «Sin costo».
- **Pendiente (manual):** revisar en el navegador la fila de talleres en un celular.
