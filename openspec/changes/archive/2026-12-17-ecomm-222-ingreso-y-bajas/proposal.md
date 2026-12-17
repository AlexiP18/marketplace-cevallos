## Why

- «Ajuste justificado» podía sumar pares a una percha sin QR, sin etiqueta y sin orden de ingreso. Quedaban a la venta y nadie podía escanearlos.
- Los pares con QR ya tienen su baja, su cuarentena y su conteo en «Control de pares».
- La tabla de «Ingreso del taller» ofrece tallas definidas en la ficha que nunca entraron al almacén.

## What Changes

- El ajuste por cantidad solo descuenta. El servidor rechaza una cantidad positiva.
- El formulario pasa a «Dar de baja pares sin QR» y aparece solo si el almacén tiene pares así.
- La pestaña «Reponer o ajustar stock» se llama «Ingreso del taller» y enlaza a «Control de pares».
- La tabla de ingreso muestra solo las tallas que ya tuvieron un ingreso. Las demás empiezan en «Gestionar variantes».

## Impact

- Capacidad: `warehouse-operations`.
- Código: `plugins/warehouse` y el recorrido guiado de `plugins/multivendor`.
- Admin API: consulta nueva `warehouseReceivedVariants`; `adjustWarehouseStock` deja de aceptar cantidades positivas.
- Sin migración.
