## Permiso mínimo
El dashboard de Vendure 3.7 consulta al arrancar `activeChannel` y `channels` (ambas como `ChannelInformation`). `channels` exige `ReadSettings` o `ReadChannel`.

Se añade `ReadChannel` porque `ScopedChannelSellerResolver` (ECOMM-62) ya sustituye `channels` y `channel` para limitarlos a los canales de la sesión. El personal del almacén no ve otros talleres. `ReadSettings` daría acceso a la configuración global, por eso no se usa.

## Roles existentes
Los roles de bodega se crean con el código `warehouse-<rol>-<perfil>` y una lista fija de permisos. La migración añade `ReadChannel` a los que no lo tienen; `role.permissions` es un simple-array, texto separado por comas. La migración `down` lo quita.

## Guardián de sesión
Antes, cualquier 403 en `CurrentUserInformation` o `ChannelInformation` borraba la sesión. Dos casos no eran sesiones inválidas:
- **la lista de canales de un rol sin `ReadChannel`**;
- **las consultas anónimas del formulario de inicio de sesión**, que siempre responden 403 y gastaban la recarga única.

Ahora solo cuentan las peticiones con `authorization` que consultan el usuario o el canal activo. El canal guardado de otro usuario (ECOMM-101) sigue detectándose, porque `activeChannel` responde 403 en ese caso.
