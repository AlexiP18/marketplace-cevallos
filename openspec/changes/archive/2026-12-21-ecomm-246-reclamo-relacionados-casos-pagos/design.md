## Context

Al rechazar y liberar la reserva, Vendure cancela el pedido y deja sus líneas en cantidad 0, el envío en 0 y el total en 0. Un reporte guarda una copia del comprobante; un reclamo no guarda nada del pago.

## Goals / Non-Goals

**Goals:** que el GAD Cevallos decida sin salir del caso; que el taller escriba al comprador desde la lista; que el modal del reclamo quepa en cualquier pantalla.

**Non-Goals:** cambiar las decisiones del caso o los límites del motivo; guardar los mensajes enviados al comprador; cambiar la ruta de navegación de la ficha.

## Decisions

- **Cantidades compradas:** la cantidad de cada línea más lo que registra `ORDER_CANCELLATION` en el historial del pedido. Los movimientos de stock se descartaron: una reserva rehecha los duplica.
- **Importes:** el total guardado al revisar el comprobante; sin él, el del pedido vigente; si está cancelado, se arma con los precios de lista, el envío y las promociones, que Vendure conserva.
- **Comprobante de un reclamo:** se lee el actual del pedido con `WarehouseService.proofForCase`, que exige ser superadministrador. En un reporte manda la copia guardada.
- **Consulta aparte:** `reputationCaseOrder` se pide por caso, cuando la tarjeta llega a la pantalla; el comprobante puede pesar 512 KB. Un caso decidido lo pide con un botón.
- **Categoría de los relacionados:** los niveles salen de los padres de las categorías del producto. La categoría general solo se usa si las demás no tienen ningún otro producto, porque mezcla calzado de adultos y de niños.
- **Chips fuera del botón de la tarjeta:** un enlace dentro de un botón no funciona con teclado ni con lector de pantalla.
- **Motivos en el dashboard:** el servidor sigue recibiendo texto de 5 a 500 caracteres, que el comprador lee en el correo y en la tienda. No hay códigos nuevos que guardar.

## Risks / Trade-offs

- [El teléfono del comprador no es un celular de Ecuador] → no aparece el chip de WhatsApp; queda el de correo.
- [Un pedido cancelado antes de ECOMM-175 no guardó su total] → se arma con los precios de lista y las promociones.
