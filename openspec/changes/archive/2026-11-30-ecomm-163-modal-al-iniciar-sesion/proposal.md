## Why
ECOMM-163: https://linear.app/joel-penaloza/issue/ECOMM-163

El modal de compras en curso dejó de aparecer al iniciar sesión en el almacén.

- **Causa:** el modal de entrada se recordaba en `sessionStorage` por usuario y almacén, es decir, por pestaña del navegador. Al cerrar sesión y volver a entrar en la misma pestaña, el registro seguía ahí y el modal no se mostraba.
- **Agravante:** al entrar solo se consultaban los avisos posteriores al último visto. Una compra activa ya vista antes no volvía a avisarse.
- **Datos de desarrollo (30-11):** los avisos del pedido de prueba de cuatro talleres sí se crearon, pero sus reservas vencieron. El filtro de ECOMM-158 los oculta correctamente.

## What Changes
- **`PendingReviewNotice`:**
  - el modal de entrada se marca con el último inicio de sesión del usuario (`activeAdministrator.user.lastLogin`, que Vendure actualiza en cada inicio), así aparece una vez por inicio de sesión;
  - al entrar se consultan todos los avisos activos sin leer (sin `afterId`), y el modal los lista junto con los comprobantes por revisar.
- **Con el dashboard abierto:** sin cambios. La consulta cada 15 s sigue abriendo el modal con lo nuevo.

## Impact
- **Contratos y esquema:** sin cambios (usa `activeAdministrator`, de Vendure).
