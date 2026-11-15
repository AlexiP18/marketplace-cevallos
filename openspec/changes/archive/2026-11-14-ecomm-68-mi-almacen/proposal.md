## Why
ECOMM-68: https://linear.app/joel-penaloza/issue/ECOMM-68

El administrador del almacén no tiene dónde editar los datos de su negocio: el formulario existe, pero solo para el superadministrador, aunque la API ya permite que el almacén edite su propio perfil. Además, la página del taller en la tienda (ECOMM-66) se ve igual para todos los talleres: no puede elegir un fondo, usar sus colores institucionales ni contar quién es.

## What Changes
- **Dashboard, Multivendedor › «Mi almacén»:** el almacén edita negocio, logo, contacto, tributación, modalidades de pago y cuentas. La cuenta de acceso del dueño (nombre, correo y foto) solo la cambia el propio dueño o el superadministrador; el servidor rechaza el intento de otro administrador del almacén.
- **Dashboard, Multivendedor › «Página en la tienda»:**
  - fondo de una galería, degradado de dos colores, color sólido o imagen propia con oscurecimiento;
  - colores principal y de acento;
  - lema, «Sobre el taller» y horario;
  - qué datos se muestran: dirección, teléfono, WhatsApp, redes y enlace al catálogo mayorista;
  - vista previa en vivo.
- **Tienda:** la página del taller aplica el fondo, los colores y la información, y el listado muestra el fondo y el lema de cada taller. Sin personalización, se ve como antes.
- **Menú del almacén:** «Vendedores» (`/seller-profiles`) e «Instituciones financieras» son del superadministrador y se ocultan y bloquean para el almacén. La lista de instituciones activas sigue disponible por API para elegir las cuentas.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `seller-management`: edición de los datos propios desde «Mi almacén» y personalización de la página del taller.
- `storefront-shopping`: página del taller personalizada.

## Impact
- `multivendor`:
  - entidad `WorkshopStorefront` y migración `1791777000000-workshop-storefront`;
  - `WorkshopStorefrontService` y módulo puro `workshop-theme.ts`, compartido por el servicio y la vista previa;
  - Admin API: `workshopBackgroundPresets`, `currentWorkshopStorefront`, `updateCurrentWorkshopStorefront`;
  - Shop API: `PublicSellerProfile.storefront`;
  - `financialInstitutions` admite `UpdateSeller` (solo instituciones activas);
  - `updateSellerProfile` protege la cuenta del dueño.
- Dashboard: rutas `/my-warehouse` y `/my-storefront`; `EditForm` se reutiliza con destino y cancelación configurables.
- Storefront: `features/seller/workshops` (`theme.ts`, datos, listado y detalle) y mensajes es/en/de.
