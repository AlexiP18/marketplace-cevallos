## Why

- «Mis pedidos» identifica cada compra por un código de 16 letras y no dice a qué talleres se compró ni quién canceló.
- En el detalle, el aviso «Comprobante rechazado» parece de todo el pedido aunque sea de un taller, y cada reserva repite un bloque aparte del estado.
- En «Agregar dirección», el título y los botones se pierden al bajar.
- «Mi perfil» queda bloqueado por una compra en la que un taller ya cobró y los demás se cancelaron.
- Un taller no se entera de un strike hasta que entra a Reputación, y su personal no tiene esa página.

## What Changes

- La primera columna es «# de orden»: la primera compra del cliente es la 1. Lleva un badge por taller con sus pares y cómo quedó.
- Los pedidos se filtran en confirmados, por confirmar, cancelados por el taller y cancelados por el cliente, del más reciente al más antiguo.
- El detalle destaca el número de orden y tiene una fila por taller con logo, código, plazo, estado y, si lo hubo, el ícono del comprobante rechazado.
- Los contactos del comprobante rechazado son íconos en círculos. El botón de «Método de envío» dice «Escribir a [taller]».
- «Agregar dirección» tiene encabezado y pie fijos.
- Lo ya cobrado de una compra con otro taller cancelado deja de bloquear el perfil.
- Un modal avisa al personal del taller cuando recibe un strike.

## Capabilities

### Modified Capabilities

- `storefront-shopping`: lista y detalle de pedidos, dirección y bloqueo del perfil.
- `marketplace-reputation`: aviso del strike al taller.

## Impact

- Shop API: consulta `activeCustomerOrderIndex` y campo `logo` en `MarketplaceWorkshopProgress`.
- Admin API: consulta `workshopStrikeNotices`, para el personal del taller del canal activo.
- Sin migraciones ni dependencias nuevas.
