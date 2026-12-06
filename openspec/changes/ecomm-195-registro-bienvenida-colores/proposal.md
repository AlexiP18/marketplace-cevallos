## Why
Revisión del 2026-12-06 (ECOMM-195) del registro de talleres, del dashboard del superadministrador y del almacenista, y de la ficha del producto:
- El registro no pide el enlace de Google Maps del local, aunque la página del taller ya lo muestra.
- El superadministrador ve a veces, al entrar, el modal «Tienes pedidos pendientes en tu almacén». El modal consultaba antes de que cargaran los permisos del canal y, en el canal principal, contaba los pedidos de todos los talleres.
- Un taller nuevo entra al dashboard sin una guía de qué configurar primero.
- El modal «Insertar imagen» de la descripción y los modales de capelladas, suelas y rangos de talla desplazan todo el modal: el título y los botones se pierden.
- Los colores de las combinaciones se escriben a mano en cada producto; no hay una paleta del taller, no hay tope de combinaciones, una combinación no puede tener nombre y, con varias filas de pestañas, estas tapan «Agregar color».
- El bloque «Precios» ocupa la columna principal con todos los ajustes a la vista.

## What Changes
- Registro (`/seller-registration`, paso 1): campo opcional «Ubicación en Google Maps» dentro de «Dirección Física Local o Taller», validado como en el servidor y enviado como `socialLinks.googleMaps`.
- Modal de pedidos pendientes: solo en el dashboard de un almacén; no para el superadministrador ni en el canal principal, y no antes de cargar los permisos.
- Guía de bienvenida: ocho pasos para el dueño del taller la primera vez que entra («Mi almacén», «Página en la tienda», «Cobros», «Envíos», catálogo, primer producto, recepción y etiquetas, usuarios). Se cierra con «Terminar» o «No volver a mostrar» y se vuelve a abrir desde «Mi almacén». Los talleres cuyo dueño ya había entrado no la ven.
- Modales con título y botones fijos y cuerpo con desplazamiento: «Insertar imagen» (ajuste del bundle) y los de valores del taller.
- Paleta de colores del taller («Administrar colores»): colores comunes (los predefinidos) más los propios con su tono; los selectores de color primario, secundario y terciario buscan en ella. Hasta 20 combinaciones por producto, nombre opcional por combinación (la pestaña se llama así o «Color N»), y las pestañas en su propia fila.
- «Precios» a ancho completo al final de la ficha: precio base y margen arriba, y en pestañas «Rangos de talla», «Capellada», «Suela» y «Extras»; debajo, los precios estimados.

## Capabilities
### Modified Capabilities
- `seller-management`: dirección del taller con Google Maps; guía de bienvenida del almacenista.
- `warehouse-operations`: aviso de trabajo pendiente solo en el dashboard del almacén.
- `footwear-catalog`: paleta de colores, combinaciones con nombre y tope, modales con título y botones fijos, ubicación de «Precios».
- `footwear-pricing`: bloque de precios con pestañas.

## Impact
- Migración `1791780300000-workshop-colors-and-welcome`: `workshop_catalog_value.colorCode` y `seller_profile.welcomeCompletedAt`; marca la guía como vista en los talleres cuyo dueño ya inició sesión.
- Admin API: `WorkshopCatalogValueKind.COLOR`, `WorkshopCatalogValue.colorCode`, `SaveWorkshopCatalogValueInput.colorCode`, `Query.warehouseWelcome`, `Mutation.completeWarehouseWelcome`. Campos opcionales; ningún cliente existente cambia.
- Campo `combinacionesColores`: nuevo subcampo `nombre` (JSON, sin migración).
- Dashboard: `footwear-catalog/dashboard` (combinaciones, selector de color, valores del taller, precios), `multivendor/dashboard` (guía y «Mi almacén»), `warehouse/dashboard/pending-review-notice.tsx`, `shared/dashboard` (ajuste del bundle y `dialog-frame.css`).
- Storefront: `features/seller/registration`, `features/seller/workshops/google-maps.ts`, mensajes es/en/de.
- `/checkout` y `/account/orders` venían sin detalle en la solicitud; no se cambian aquí.
