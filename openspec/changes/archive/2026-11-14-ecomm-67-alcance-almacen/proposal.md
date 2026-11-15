## Why
ECOMM-67: https://linear.app/joel-penaloza/issue/ECOMM-67

En el dashboard, el administrador de un almacén ve «Vendedores» y «Canales» en la sección Configuración (Administration). No es solo el menú: con la cuenta del almacén Nike, la Admin API devolvía los 6 vendedores y los 6 canales de la plataforma, con sus códigos. El rol `seller-admin-*` tiene `ReadSeller` y `ReadChannel`, porque el dashboard los necesita para el canal propio, y las consultas de Vendure no filtran por el usuario.

## What Changes
- **Admin API:** `channels`, `channel`, `sellers` y `seller` responden, para quien no es superadministrador, solo con sus canales y los vendedores de esos canales. El filtro se fuerza con `AND`, así que un filtro o un `OR` enviado por el cliente no lo anula. Los permisos requeridos siguen siendo los de Vendure.
- **Dashboard:** el menú del almacén oculta «Vendedores» y «Canales» de Configuración. Al abrir esas rutas directamente se muestra «Sección no disponible».
- **Superadministrador:** sin cambios.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `vendor-channels`: alcance de vendedores y canales para el administrador del almacén.

## Impact
- `multivendor`: nuevo `ScopedChannelSellerResolver`, que sustituye las cuatro consultas de la Admin API con el mismo nombre; alcance del dashboard (`superadmin-scope`, `superadmin-navigation` y `navigation-scope.css`).
- Sin migraciones ni cambios en los roles.
