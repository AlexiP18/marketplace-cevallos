## Why
ECOMM-55: https://linear.app/joel-penaloza/issue/ECOMM-55/unificar-diseno-visual-del-dashboard-con-la-identidad-calzarte
La administración conserva una paleta verde ajena a la identidad actual de CalzArte. Su presentación necesita una jerarquía y superficies coherentes en claro, oscuro y móvil.

## What Changes
- Unificar colores de marca, navegación, acceso, tarjetas, tablas, filtros y formularios.
- Mejorar legibilidad, foco y adaptación a pantallas estrechas mediante los slots públicos del SDK.
- Conservar menús, roles, canales y funcionalidades de todas las extensiones.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `admin-platform`: coherencia visual y legibilidad de controles de administración.

## Impact
Tema Vite y CSS/composición UI de multivendedor y estadísticas. No cambian contratos API, entidades, Worker, reglas de permisos ni datos persistentes. Reutilizar SDK y proveedores existentes.
