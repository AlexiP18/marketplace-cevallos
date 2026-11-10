## Context

Vendure ya tiene SearchInput.footwear, catálogo JSONB, stock por percha, reservas BullMQ y separación de pedidos. El checkout exige cliente y envío antes de reservar. Los comprobantes administrativos están protegidos; hace falta entrada segura para el comprador.

## Decisions

Reutilizar el filtro JSONB; añadir filtro de taller antes de paginar y una proyección pública tipada en frontend. No consultar Admin API desde la tienda. TanStack Query usa acciones servidor autenticadas y SSR inicial. Compartir URL conserva modo y filtros; historial restaura estado.

Las curvas agregan cantidades mediante API nativa multi-item e informan errores parciales, sin declarar reservas hasta confirmación real. El drawer refresca el pedido y agrupa por propietario. La carga de comprobante valida tamaño, formato y firma en servidor, comprueba pertenencia del pedido y registra únicamente en sus subórdenes pendientes. No aprueba pagos.

Demo solo con fallo de API en desarrollo/previsualización identificada, sin carrito, archivos ni reservas reales. Datos faltantes se señalan como no publicados. Talla por longitud usa estimación y recomienda confirmar con el taller; nunca representa una equivalencia exacta sin tabla del fabricante. Latencia es de consulta completa, no una certificación del índice GIN.

## Risks / Trade-offs

Precios del servidor sin descuentos mayoristas supuestos. Audio/háptica opcionales, apagados por defecto. La disponibilidad pública es instantánea y se vuelve a comprobar al reservar. Mantener idiomas y checkout, aunque el nuevo catálogo se orienta inicialmente al público hispanohablante del HUB.
