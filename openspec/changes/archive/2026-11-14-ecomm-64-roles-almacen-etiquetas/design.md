## Roles de usuarios del almacén
`WarehouseUserService.managerProfile()` ya exige que el usuario sea el superadministrador o tenga el rol `seller-admin-<slug>` del canal activo. `roleFor()` reutiliza el rol `warehouse-<perfil>-<id>` si existe en ese canal. Si no existe, lo guarda con `TransactionalConnection` (`Role` con `channels: [profile.channel]`) y los permisos fijos de `rolePermissions`: solo consulta para el bodeguero, y pedidos más `ManageWarehouseDispatch` para el despachador.

No se otorga `CreateAdministrator` al rol del almacén, porque le permitiría crear administradores con cualquier rol del canal.

## Nombres de opciones en el PDF
`translatedOptions(options, languageCode)` toma el nombre de la traducción de cada opción en el idioma de la petición, con respaldo en el nombre existente o en la primera traducción. `labelFields()` no cambia.

## Riesgos
El rol creado directamente no publica `RoleEvent`. Ningún suscriptor del proyecto depende de ese evento.
