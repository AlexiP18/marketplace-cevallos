## Why
ECOMM-158: https://linear.app/joel-penaloza/issue/ECOMM-158

- El aviso en vivo listaba compras ya verificadas, despachadas o canceladas.
- En Etiquetas, al elegir un producto, el lienzo crecía.
- «Propiedades de la etiqueta» ocupaba la columna derecha.
- El aviso de logo mandaba a «Vendedores», que el almacén no ve.
- En Pagos y despacho la tarjeta del pedido no mostraba qué se compró.

## What Changes
- **Aviso en vivo:** `WarehouseNoticeService.latest` solo devuelve avisos de compras activas:
  - «Nueva compra» y «Comprobante por revisar», con el pedido en `ArrangingPayment`;
  - «Pago confirmado», hasta despachar.
  - Notificaciones conserva el historial completo.
- **Etiquetas:**
  - las propiedades van arriba, en una sola fila;
  - la página tiene `min-w-0` y «Generar etiquetas» tiene `contain: inline-size`, para que la tabla de cantidades no ensanche la página ni el lienzo;
  - el aviso de logo dice «Multivendedor → Mi almacén».
- **Pagos y despacho:** la tarjeta muestra hasta 3 productos con su cantidad y cuántos más hay.

## Impact
Sin cambios de API ni de esquema.
