## Why
ECOMM-122: https://linear.app/joel-penaloza/issue/ECOMM-122

En el paso 1 del checkout, el modal «Agregar dirección» no tenía cabecera ni pie fijos. La ciudad y la provincia eran texto libre, con la ciudad primero, y el país ofrecía los 248 países de Vendure aunque la tienda solo envía dentro de Ecuador. El propietario pidió:

- provincia y, a su lado, la ciudad de esa provincia;
- Ecuador fijo;
- registrar estos datos en Vendure según su estructura.

## What Changes
- **Vendure** (migración `1791778400000-ecuador-provinces`):
  - las 24 provincias quedan como `Province` hijas del país EC, con su código ISO 3166-2 y nombre en español e inglés;
  - Ecuador es el único país habilitado, así que `availableCountries` solo devuelve EC;
  - Vendure no tiene entidad para ciudades: los 221 cantones viven en `plugins/marketplace/ecuador-regions.ts`, por código de provincia.
- **Shop API:** la consulta pública `ecuadorProvinces { code name cities }` devuelve las provincias habilitadas en la base, traducidas, con sus cantones (`EcuadorRegionsService`).
- **Checkout:**
  - un único componente de campos (`AddressFields`) para invitado, primera dirección y direcciones siguientes;
  - provincia y, a su lado, ciudad: la ciudad se habilita al elegir provincia y se limpia al cambiarla;
  - país «Ecuador» de solo lectura, con candado y aviso;
  - código postal opcional;
  - un único modal (`AddressDialog`), con cabecera fija (ícono, título y cerrar) y pie fijo (indicación, Cancelar y Guardar dirección).

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `storefront-shopping`: requisito nuevo, «Dirección de envío en Ecuador».

## Impact
- **Datos:** la migración agrega 24 regiones y deshabilita los demás países. Las direcciones guardadas no cambian. `down()` borra las provincias y vuelve a habilitar todos los países.
- **Servidor:** `marketplace` (consulta, servicio y datos de cantones).
- **Tienda:** `features/checkout` (campos y modal de dirección; las provincias se cargan con el checkout).
