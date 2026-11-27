## Why
ECOMM-146: https://linear.app/joel-penaloza/issue/ECOMM-146

- En Revisión de pagos, el «Motivo de rechazo» se mostraba siempre junto a «Aprobar pago».
- Despacho no admitía la guía de envío del transportista.
- «Por despachar» no distinguía los pedidos ya alistados.
- Tras «Confirmar despacho» no había un aviso claro.
- Multivendedor → Envíos fallaba en el almacén con «Cannot return null for non-nullable field ShippingCarrier.offered.».

## What Changes
- **Revisión:**
  - «Rechazar y liberar reserva» muestra el motivo, con «Confirmar rechazo» y «Cancelar».
- **Documentos:**
  - nuevo tipo `GUIA_ENVIO` «Guía de envío» (PDF, PNG o JPG);
  - la migración `1791779400000` cambia el CHECK de `warehouse_dispatch_document`;
  - el correo al comprador menciona las guías.
- **Por despachar:**
  - `warehouseDispatchOrders` agrega `picking { scanned, total, completedAt }`;
  - primero van los pedidos alistados por completo, en el orden en que se terminaron, con el chip «Listo»;
  - después van los que faltan, con «Alistando n/m» o «Por alistar».
- **Confirmar despacho:**
  - muestra «Pedido X despachado correctamente» (toast);
  - abre el pedido en «Despachados».
- **Enlaces:**
  - `?pedido=` del correo, del modal o de Notificaciones abre el pedido en su sección y pestaña, también con la página abierta (`sectionFor`);
  - se aplica una vez por enlace.
- **Envíos:**
  - `MarketplaceShippingService.overview` devuelve `baseCarriers` con `offered` y `customRates`, sin modificar la lista cargada.
