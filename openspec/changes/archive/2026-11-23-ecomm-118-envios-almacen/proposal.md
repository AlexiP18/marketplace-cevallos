## Why
ECOMM-118: https://linear.app/joel-penaloza/issue/ECOMM-118

El propietario decidió cómo funcionan los envíos:

- **Transportistas propios:** cada almacén gestiona sus proveedores de envío, con sus datos y costos.
- **Lista base:** hay una lista base del Ecuador con tarifas según la distancia y el peso, que se puede cambiar.
- **Envío comunitario:** cada almacén puede adscribirse. Si todos los talleres de un carrito lo están, se coordinan y se cobra un solo envío. Si no, cada taller cobra el envío de sus productos.
- **Notificaciones:** un apartado para coordinar mejor esos envíos.

**Antes:** había dos métodos globales (Standard $5 y Express $10), cobrados una vez al primer taller del carrito. La preferencia de «envío conjunto» existía, pero no se usaba.

## What Changes
- **Servidor (plugin `shipping`):**
  - **Transportistas:** con contacto, sitio, enlace de rastreo, notas y tarifas por zona (precio base hasta X kg, valor por kg adicional y días de entrega).
    - La lista base (sin canal) trae 6 transportistas con tarifas **referenciales** y la edita el superadministrador.
    - Cada almacén copia los que usa. Un almacén sin transportistas propios usa la lista base.
  - **Ajustes del almacén:** origen (provincia y cantón, por defecto Cevallos, Tungurahua), peso por par predeterminado y envío comunitario (la preferencia existente).
  - **Zonas desde el origen:** Local (mismo cantón), Provincial, Regional (provincias vecinas, con la vecindad de las 24 provincias), Nacional y Galápagos.
  - **Peso:** campo opcional «Peso por par» del producto; si falta, el peso por par del almacén.
  - **Método «Envío por taller»:** su verificador y su calculador usan las elecciones guardadas en el pedido. Standard y Express quedan con borrado lógico.
  - **Reparto entre pedidos:** al dividir el pedido, cada pedido de taller lleva su parte (por taller, o la comunitaria repartida por peso). El reparto se congela en el pedido.
  - **Envío comunitario:** registra el envío y avisa a los talleres. Tiene hilo de mensajes, «entregué mis pares», guía de despacho (solo quien consolida) y cancelación si el pedido se cancela.
- **Dashboard:**
  - Multivendedor → Envíos: ajustes, transportistas, copia desde la lista base y simulador. El superadministrador ve «Transportistas base».
  - Multivendedor → Notificaciones, con un aviso en la campana mientras haya no leídas.
  - Se retira la tarjeta «Envío conjunto» de Métodos de envío, que decía que la función no estaba activa.
- **Tienda:** el paso de envío del checkout ofrece un transportista por taller, con costo según zona y peso. En modo comunitario ofrece un solo envío, que consolida el taller dueño del transportista.

## Capabilities
### New Capabilities
- `warehouse-shipping`: transportistas y tarifas por almacén, lista base, zonas, peso y cobro por taller.
### Modified Capabilities
- `combined-shipping`: «Preferencia por almacén» se reemplaza por «Preferencia de envío comunitario por almacén», que ya activa el envío comunitario. Se añaden el cobro único y la coordinación con notificaciones.

## Impact
- **Datos:**
  - migraciones `1791778100000-warehouse-shipping` (tablas, lista base, columnas `product.customFieldsPesoparkg` y `order.customFieldsMarketplaceshipping`, método nuevo y borrado lógico de Standard y Express);
  - migración `1791778200000-community-shipments`.
- **Contratos:**
  - Admin API: `warehouseShipping`, `save*`, `importBaseShippingCarrier`, notificaciones y envíos comunitarios;
  - Shop API: `marketplaceShippingOptions` y `setMarketplaceShipping`. `setOrderShippingMethod` con Standard o Express deja de servir.
- **Marketplace:**
  - `MarketplaceSellerStrategy` reparte el envío entre los pedidos de taller (los pedidos anteriores conservan el envío en el primero);
  - el interceptor de la reserva bloquea `setMarketplaceShipping`.
- **Promoción existente:** la promoción «Envío gratis sobre $50» sigue activa y anula estos costos en casi todas las compras. Decidir si se mantiene.
