## Why
ECOMM-181: https://linear.app/joel-penaloza/issue/ECOMM-181

Quedaban cuatro alertas del navegador: tres `window.confirm` del dashboard, que ya incumplían «Confirmacion accesible para acciones destructivas del dashboard» (`admin-platform`), y el `window.alert` de la tienda tras un despliegue.

## What Changes
- **Dashboard:** desconectar PayPal, volver a la tabla de tallas de referencia y eliminar variantes confirman con `ConfirmDialog`.
- **Tienda:** el aviso de versión nueva es un modal con «Recargar página». La página se recarga al pulsarlo.

## Impact
- Sin contratos nuevos ni migraciones. El dashboard no necesita cambios de especificación: cumple el requisito que ya existe.
