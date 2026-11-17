## Why
ECOMM-100: https://linear.app/joel-penaloza/issue/ECOMM-100

El usuario no quiere configurar una variable de servidor (`MARKETPLACE_ADMIN_EMAIL`, ECOMM-99) para recibir el aviso de las solicitudes de talleres. Eligió que vaya al correo de soporte técnico que ya se edita en el dashboard.

## What Changes
- **Destinatario:** el aviso «Nueva solicitud de taller» va al correo de soporte de Ayuda y soporte (`SupportContact.email`, ECOMM-85).
- **Sin correo de soporte:** no se envía el aviso ni se registra un error.
- **Configuración:** se elimina `MARKETPLACE_ADMIN_EMAIL` de `vendure-config.ts`, `.env.example` y la documentación.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `transactional-emails`: destinatario del aviso de solicitudes de talleres.

## Impact
- **Servidor:**
  - `SupportPlugin` exporta `SupportService`;
  - `NotificationsPlugin` lo importa y añade `SellerRegistrationNotifier` y `SellerRegistrationAdminNoticeEvent`;
  - `email-handlers.ts` (`calzarteEmailHandlers` vuelve a ser una lista);
  - `vendure-config.ts` y `.env.example`;
  - la prueba `test/transactional-emails.test.cjs`.
- **Documentación:** README de plantillas y runbook.
