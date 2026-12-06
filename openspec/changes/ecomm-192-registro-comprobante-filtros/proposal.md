## Why
La revisión del 2026-12-06 (ECOMM-192) señala cuatro problemas:
- En el registro de talleres, el identificador URL deja de seguir al nombre comercial al editarlo en medio, pegarlo o borrarlo.
- Los errores que aparecen al pulsar «Completar registro de almacenista» quedan en un paso anterior, fuera de la vista.
- «Demasiados intentos» no dice cuánto esperar.
- El comprobante del checkout rechaza una foto de 1712 KB porque el tope es 512 KB.
- Las listas de Pagos y despacho no tienen buscador ni filtros.

## What Changes
- Registro de talleres:
  - El identificador se recalcula completo con cada cambio del nombre comercial. Un identificador escrito a mano se respeta hasta que se vacía.
  - Con errores al enviar, un aviso en la esquina superior derecha lista los campos que fallan, con su paso. La pantalla va al paso y al primer campo, que recibe el foco. Cada error del aviso lleva a su campo.
  - Un error del servidor sobre un campo (slug en uso, celular repetido, RUC, JNDA, cuenta) marca ese campo y lleva a él.
  - «Demasiados intentos»:
    - el aviso dice cuántos minutos faltan;
    - el botón muestra una cuenta regresiva y no envía hasta que termina;
    - los datos del formulario se conservan.
- Límite de intentos de la API:
  - el rechazo dice cuántos minutos faltan y lleva los segundos en `extensions.retryAfterSeconds`;
  - las reglas y sus topes no cambian.
- Comprobante del checkout:
  - se acepta un solo archivo;
  - una foto o captura de más de 300 KB, o una WebP, se comprime en el navegador a JPG de hasta 1600 px y 300 KB;
  - se envía y se guarda la versión comprimida;
  - un PDF mantiene el tope de 512 KB.
- Pagos y despacho:
  - Las listas «Por revisar», «Revisado», «Cancelado», «Por despachar» y «Despachados» tienen un buscador por cliente, código, producto o fecha.
  - «Filtros» agrega fecha, cliente y un valor propio de cada pestaña:
    - estado del comprobante en la revisión;
    - alistamiento en «Por despachar»;
    - transportista en «Despachados».
- Las pestañas «Tiempo», «Cliente» y «Comprobante» de la columna derecha ya están en ECOMM-191 (MR !97). Este cambio parte de esa rama.

## Capabilities
### Modified Capabilities
- `seller-management`: slug derivado del negocio, errores del registro y espera tras el límite de intentos.
- `security`: el límite de intentos indica la espera.
- `storefront-shopping`: comprobante comprimido de un solo archivo.
- `warehouse-operations`: buscador y filtros en las listas de Pagos y despacho.

## Impact
- Tienda:
  - `apps/storefront/src/features/seller/seller-registration-form.tsx`, `actions.ts`, `types.ts`;
  - `registration/slug.ts` y `registration/form-errors.ts`;
  - `components/ui/form.tsx`, que marca cada control con `data-field`;
  - los mensajes del registro.
- Tienda: `apps/storefront/src/features/catalog/proof-upload.tsx`, `proof-rules.mjs`, `proof-compress.ts` y los mensajes del catálogo.
- Servidor: `apps/server/src/plugins/security/rate-limit.ts`, `redis-rate-limit.ts` y `api/rate-limit.interceptor.ts`.
- Dashboard: `apps/server/src/plugins/warehouse/dashboard/dispatch-page.tsx`, `order-filters.ts` y `order-filters-bar.tsx`. Los filtros trabajan sobre los pedidos que ya trae `warehouseDispatchOrders`, sin consultas nuevas.
- Sin migraciones. El servidor sigue validando el comprobante con el mismo tope.
