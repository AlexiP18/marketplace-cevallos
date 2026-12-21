## 1. Tienda

- [x] 1.1 `claim-dialog.tsx`: título y botones fijos, cuerpo que se desplaza y error en el pie.
- [x] 1.2 `related-categories.ts` y `related-products.tsx`: de la categoría más específica a la general; la sección pasa debajo del producto.

## 2. Casos del GAD Cevallos

- [x] 2.1 `reputationCaseOrder` y `caseOrderAmounts`: productos, importes, plazo, comprobante, historial y el otro caso del pedido.
- [x] 2.2 `reputationCaseProof` responde en un reclamo con el comprobante actual.
- [x] 2.3 `case-order.tsx`: el caso por decidir muestra todo al llegar a la pantalla.

## 3. Revisión de pagos

- [x] 3.1 `payment-contact.ts` y los chips de WhatsApp y correo en cada tarjeta.
- [x] 3.2 `rejection-reasons.ts`: lista de motivos y campo solo con «Otro».

## 4. Verificación

- [x] 4.1 `test/ecomm246.test.cjs`, `tests/products/related-ecomm246.test.mjs` y la integración `test:reputation-cases` ampliada con el pedido del caso, el reclamo y el taller sin acceso.
- [x] 4.2 Tipos del servidor, del dashboard y de la tienda; ESLint; arquitectura; builds de producción de la tienda y del dashboard.
- [x] 4.3 Modal del reclamo en siete tamaños, de 320 × 568 a 1440 × 900: sin salirse de la pantalla, con título y botones a la vista y el último campo alcanzable.
- [x] 4.4 Fichas `bota-trekking`, `samba` y `all-star`: relacionados debajo del producto y sin desborde a 382, 594, 669 y 951 px.
- [x] 4.5 Caso por decidir de un pedido cancelado: comprobante, producto con cantidad 1 y total de $20,06; axe sin problemas en claro y oscuro.
- [x] 4.6 Chips y motivos en la copia aislada: un rechazo con un motivo de la lista queda guardado y pasa al mensaje de WhatsApp.
