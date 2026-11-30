## Implementation
- [x] 1.1 Modal del comprobante rechazado con cabecera, cuerpo y pie.
- [x] 1.2 «Sin stock» y WhatsApp en «Mide tu pie».
- [x] 1.3 Quitar la opción elegida con un segundo clic; icono en «Limpiar selección».
- [x] 1.4 Pedidos rápidos por WhatsApp en el pago.
- [x] 1.5 Pruebas.

## Evidence
- **Pruebas:**
  - `tests/products/storefront-ecomm153.test.mjs` (4 pruebas);
  - `tests/products/selectable-options.test.mjs` ajustada;
  - suite de la tienda 207/207.
- **Tipos:** `tsc` de la tienda sin errores.
- **Pendiente (manual):** revisar en el navegador la ficha, «Mide tu pie», el paso de pago y el modal del comprobante rechazado. No se ejecutó `next build`: el servidor de desarrollo de la tienda estaba corriendo en la misma carpeta.
