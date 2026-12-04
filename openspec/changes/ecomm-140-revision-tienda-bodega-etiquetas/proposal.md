## Why
Revisión funcional del 2026-12-04 sobre la tienda, el dashboard del almacén, Etiquetas y Bodega. Issues: ECOMM-140 (favoritos y carrito), ECOMM-148 (aviso de inicio de sesión), ECOMM-158 (aviso de entrada del almacén), ECOMM-149 (Alistamiento), ECOMM-146 (Despacho), ECOMM-168 (editor de etiquetas) y ECOMM-173 (strikes).

- «Mis favoritos» se compartía entre las cuentas que iniciaban sesión en el mismo navegador.
- El carrito lateral no mostraba color, talla, capellada, suela ni cantidad del par.
- Un strike al cliente no avisaba en vivo ni al GAD Cevallos ni al cliente.
- Con credenciales inválidas, el dashboard mostraba dos mensajes en inglés.
- Con un pago de PayPal, el administrador del almacén entraba sin aviso aunque faltaba alistar y despachar.
- El editor de etiquetas desbordaba variables, mostraba el aviso del QR todo el tiempo y no dejaba ampliar el lienzo.
- Las tarjetas de Alistamiento mostraban solo el código; el modal de escaneo se cerraba con cada par.
- Las tarjetas de «Despachados» no mostraban la fecha del despacho.

## What Changes
- Favoritos por cuenta (clave del navegador por cliente); sin sesión no hay favoritos.
- Carrito lateral con color, talla, capellada, suela, cantidad y SKU de cada par.
- `errorResult` de autenticación traducidos al español; un solo mensaje por error de inicio de sesión.
- Consulta `warehousePendingWork`: el modal de entrada del almacén recuerda, en cada inicio de sesión, los comprobantes por revisar, los pedidos pagados por alistar y los alistados por despachar.
- Alistamiento: tarjetas con cliente y fecha; búsqueda por cliente; el modal de escaneo muestra los datos del cliente y sigue abierto hasta validar todos los pares del pedido.
- Despacho: fecha del despacho en las tarjetas de «Despachados».
- Editor de etiquetas: pestañas «Propiedades» y «Variables», variables en acordeones y una por fila, columna izquierda de 24rem, columnas laterales plegables y aviso del QR solo al intentar guardar.
- Consulta `reputationNotices` (solo SuperAdmin) y modal en vivo del strike en el dashboard; en la tienda, modal del strike con «Apelar este strike».

## Impact
- Capacidades: `storefront-shopping`, `administrator-login`, `warehouse-operations`, `label-design-printing`, `marketplace-reputation`.
- API de administración: `warehousePendingWork`, `reputationNotices`, y `placedAt` y `customer` en `WarehousePickOrder`. Campos nuevos, sin cambios incompatibles.
- Sin migraciones.
