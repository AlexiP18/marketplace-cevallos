## Why
ECOMM-108: https://linear.app/joel-penaloza/issue/ECOMM-108

En Bodega → Pagos y despacho, «Guardar comprobante» y «Confirmar despacho» no hacían nada.

- **Causa:** el `Button` del dashboard (Base UI) es `type="button"` por defecto, y sin `type="submit"` no envía su formulario.
- **Evidencia:** en producción no hay ningún comprobante guardado (`warehouse_order_operation` vacía). El pedido de Calzado Nuevo se canceló al vencer su reserva.

## What Changes
- `type="submit"` en los dos botones; «Guardar comprobante» muestra «Guardando…».
- El mensaje de resultado pasa debajo de las acciones, junto a los botones.
- La prueba `dashboard-forms.test.cjs` exige que cada `<form onSubmit>` de las pantallas propias tenga un botón de envío.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
Ninguna. Restablece lo que ya exige `warehouse-operations` (registrar el comprobante y el despacho): no hay comportamiento nuevo que especificar. Por eso se usa `skip_specs: true`.

## Impact
- **Código:** `warehouse/dashboard/dispatch-page.tsx`.
- **Prueba:** `test/dashboard-forms.test.cjs`.
