## Por qué un servicio y un evento propio
`EmailEventListener.filter` es síncrono, así que no puede consultar la base de datos. Si el correo se buscara en `loadData` y faltara, el manejador tendría que fallar, y EmailPlugin registra un error en cada registro.

En su lugar:
1. `SellerRegistrationNotifier` (en `NotificationsPlugin`) se suscribe a `SellerRegisteredEvent` con el perfil pendiente.
2. Lee el contacto con `SupportService.contact(ctx)`, el servicio que exporta `SupportPlugin`.
3. Solo si hay correo publica `SellerRegistrationAdminNoticeEvent(ctx, profile, recipient)`.
4. El manejador `seller-registration-admin` escucha ese evento y usa `recipient`.

Consecuencias:
- **Destinatario al día:** el correo se lee en cada solicitud, así que cambiarlo en el dashboard no requiere reiniciar.
- **Errores:** un fallo al leer el contacto queda como aviso en el registro y no afecta al registro del taller.

## Límites entre dominios
`NotificationsPlugin` importa `SupportPlugin` y usa solo el servicio que este exporta; no lee sus entidades directamente.
