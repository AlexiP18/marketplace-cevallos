## Why
ECOMM-106: https://linear.app/joel-penaloza/issue/ECOMM-106

Después del despliegue de !57, un comprador vio «Error saving address: Server Action "40b889…" was not found on the server» al guardar una dirección.

- **Causa:** la pestaña tenía el código del build anterior, y Next identifica cada acción de servidor por un id que cambia entre builds.
- **Evidencia:** el id no está en el manifiesto del build activo, y el log de la tienda registró 11 errores así en 40 minutos.
- **Alcance:** pasa en cada despliegue, a cualquiera con una página abierta.

## What Changes
- **`platform/stale-deployment.ts`:** detecta el error con `unstable_isUnrecognizedActionError` (Next 16). Recarga la página una vez, con un aviso traducido, y no repite la recarga en 30 s para evitar bucles.
- **Dónde se aplica:**
  - en los `catch` de direcciones y del checkout (contacto, envío, dirección, revisión y pagos manuales o PayPal);
  - en `StaleDeploymentGuard`, que atiende las promesas rechazadas sin capturar;
  - en `site/locale-error.tsx`, la página de error de `[locale]`, con «Reintentar» para los demás errores.
- **Mensajes de direcciones:** traducidos (es, en, de); antes estaban en inglés fijo.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `storefront-shopping`: versión nueva de la tienda durante una compra.

## Impact
- **Solo la tienda:** sin cambios en la API ni en el despliegue.
- **Prueba:** `tests/platform/stale-deployment.test.mjs`.
