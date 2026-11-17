## Why
ECOMM-76: https://linear.app/joel-penaloza/issue/ECOMM-76

El almacén no podía publicar la ubicación de su local: la página del taller solo mostraba la dirección en texto.

## What Changes
- **Dashboard:** campo «Ubicación en Google Maps (enlace)» en «Mi almacén», en la edición del superadministrador y en el alta de vendedores, con una ayuda para copiarlo desde Google Maps. El detalle del vendedor lo muestra.
- **Servidor:** `SocialLinks.googleMaps` (Admin y Shop). Es opcional y solo acepta `https` de `google.com/maps`, `google.com.ec/maps`, `maps.google.com`, `maps.app.goo.gl` y `goo.gl/maps`.
- **Tienda:** «Ver en Google Maps» junto a la dirección del taller, en otra pestaña. Se muestra solo si el taller muestra su dirección.
- **Corrección (ECOMM-68):** «Mi almacén» no se podía guardar si el logo se había subido desde otro canal (por ejemplo, en el registro): el servidor revalidaba el logo actual aunque no cambiara. Ahora solo valida un logo nuevo, igual que la foto del administrador.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `seller-management`: ubicación del local en Google Maps.
- `storefront-shopping`: enlace a Google Maps en la página del taller.

## Impact
- Servidor:
  - `plugins/shared/google-maps.ts` (puro);
  - `SellerRegistrationService.validateSocialLinks`;
  - tipos y esquema de `SocialLinks`;
  - `SellerProfileService.update` (logo);
  - `src/gql/graphql-env.d.ts`, regenerado con el esquema actual.
- Dashboard: formularios de edición y alta, y detalle del vendedor; `tsconfig.dashboard.json`.
- Storefront: `features/seller/workshops` (`contact.ts`, `data.ts` y página del taller) y mensajes es/en/de.
- Sin migraciones: `socialLinks` es JSON.
