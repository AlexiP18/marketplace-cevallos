## Implementación
- [x] 1.1 Entrega al turno del pedido de cada taller, con su factura, y bloqueo de su despacho por separado.
- [x] 1.2 Documentos del almacén de turno, sección «Envío comunitario» y despacho conjunto de los pedidos incluidos.
- [x] 1.3 «Pagos y despacho» del taller: estado «Entregado al turno» y solo la factura obligatoria.
- [x] 1.4 Quitar el registro manual de la entrega y de la guía en «Notificaciones».

## Verificación
- [x] 2.1 Pruebas del servidor, tipos del dashboard y build.
- [x] 2.2 Prueba de integración aislada del despacho conjunto (`npm run test:community-dispatch`).
- No verificado: la revisión en el dashboard con dos talleres y el almacén de turno. El despacho conjunto se comprobó solo con la prueba de integración aislada (dos talleres, envío 8 SHIPPED, pedidos 100 y 101 Shipped con la guía COM-GUIA-1); queda pendiente en ECOMM-190.
