## Why
ECOMM-162: https://linear.app/joel-penaloza/issue/ECOMM-162

El superadministrador podía suspender un taller, o cambiar sus datos (cuentas de cobro, contacto), mientras un comprador esperaba pagarle o tenía un pedido pagado sin despachar. Al suspenderlo se cierran sus sesiones: el comprador se quedaba sin quien revise su comprobante o le despache.

## What Changes
- **Módulo puro `multivendor/active-sales.ts`:**
  - `ACTIVE_SALE_STATES`: los pedidos de taller en `ArrangingPayment`, `PaymentAuthorized`, `PaymentSettled` o `PartiallyFulfilled`;
  - `activeSalesBlock`: el motivo del bloqueo.
- **`SellerProfileService.activeSales`:** cuenta esos pedidos por el canal de sus líneas.
  - `suspend` lo rechaza con ventas en curso.
  - `update` también, cuando lo hace el superadministrador. El propio taller sigue pudiendo editar «Mi almacén».
- **Admin API:** `SellerProfile.activeSales: Int!`, visible para el superadministrador o el propio taller.
- **Dashboard, en el detalle del vendedor:**
  - «Editar datos» y «Suspender» quedan desactivados, con un icono de candado;
  - un aviso explica cuántas ventas en curso hay y cuándo se podrá;
  - la página de edición, abierta por enlace directo, muestra el mismo aviso en lugar del formulario.

## Impact
- **Contratos:** un campo nuevo en `SellerProfile`.
- **Acoplamiento:** Multivendedor cuenta pedidos de taller (`order`, `order_line`) para la regla; se registra en `docs/architecture.md`.
- **Excepción:** el bloqueo por 3 strikes (ECOMM-152) no cambia: es una sanción y no espera a que terminen las ventas.
