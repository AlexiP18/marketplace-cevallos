## Why
ECOMM-157: https://linear.app/joel-penaloza/issue/ECOMM-157

- El comprador puede pedir una rebaja por WhatsApp (ECOMM-153), pero el taller no tenía cómo darla dentro de la tienda.
- Hacía falta un cupón del taller que el comprador aplique en el paso «Pago», por producto.

## What Changes
- **Plugin nuevo `coupons`:**
  - tabla `marketplace_coupon` (migración `1791779800000`) que une la promoción con el taller;
  - `CouponService`: crear, listar, activar, desactivar y borrar.
- **Cada cupón es una promoción de Vendure:**
  - código, acción `products_percentage_discount` sobre las variantes del taller, vencimiento y usos;
  - va asignada al canal del taller y al canal por defecto;
  - los usos se guardan al doble, porque cuentan el pedido del taller y el principal.
- **Dashboard → Multivendedor → Cupones:**
  - **taller:** formulario (código generado, %, productos con buscador, vencimiento, usos y usos por cliente) y su lista con estado, usos, copiar, activar o desactivar, y borrar;
  - **superadministrador:** ve los cupones de todos los talleres.
- **Checkout:**
  - `applyWorkshopCoupon` y `removeWorkshopCoupon` (Shop API), solo con la reserva vigente y la parte del taller sin pagar ni con comprobante en revisión o aprobado;
  - el cupón se valida en el canal del taller y debe ser de ese taller y aplicarse a algún producto del pedido;
  - se recalculan el pedido del taller y el principal sin tocar el envío;
  - `SellerPaymentInstruction` gana `couponCodes` y `discount`.
- **Tienda, paso «Pago»:** «¿Tienes un cupón de {taller}?» en el bloque de cada taller, con aplicar, el descuento y quitar.

## Impact
- **Esquema:** una tabla nueva.
- **Contratos:** dos mutaciones y dos campos en la Shop API, y tres mutaciones y dos consultas en la Admin API.
- **Pagos:** el importe del comprobante y el de PayPal salen del total del pedido del taller, ya con el descuento.
