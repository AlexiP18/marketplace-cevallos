## Why
ECOMM-175: https://linear.app/joel-penaloza/issue/ECOMM-175

Hallazgo B2 de la auditoría. Un solo taller podía bloquear a un cliente con tres reportes, incluso desde la cuenta de un despachador.

Decisión del usuario:
- un strike vigente por reporte entre el mismo taller y cliente;
- el reporte lo hace solo el administrador del taller.

## What Changes
- **`reportCustomerFromPayment`:**
  - exige `UpdateSeller`, y el servicio comprueba que quien reporta sea el administrador dueño del canal;
  - rechaza el reporte si el taller ya tiene un strike vigente con ese cliente.
- **Pagos y despacho:** el modal «¿Reportar al cliente?» solo aparece al administrador del taller.
- **Corrección hallada al probar contra la base real:**
  - la lista de casos y el reporte usaban `order.totalWithTax`, que no es una columna;
  - ahora se usa `subTotalWithTax + shippingWithTax` y el total guardado al revisar el comprobante.

## Impact
- **Contratos:** cambia el permiso de `reportCustomerFromPayment` (de `ManageWarehouseDispatch` a `UpdateSeller`).
- **Sin migraciones.**
