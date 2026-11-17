## Why
ECOMM-99: https://linear.app/joel-penaloza/issue/ECOMM-99

En las pruebas de producción del 2026-11-17 aparecieron dos huecos:
- **Registro de talleres sin correo:** registrar un taller no envía nada. El taller no recibe confirmación, el superadministrador no se entera de la solicitud y el taller no sabe si fue aprobado, rechazado o suspendido.
- **Aviso equivocado en Mayorista B2B:** sin sesión, el aviso dice «Inicia sesión para comprar», aunque ahí solo se cotiza.

## What Changes
- **Correos al taller** (correo de administración del perfil):
  - `seller-registration-received` al registrarse pendiente de aprobación;
  - `seller-approved` al aprobarlo o reactivarlo;
  - `seller-rejected` y `seller-suspended`, con el motivo.
- **Aviso al administrador:** `seller-registration-admin` con los datos y el enlace a la solicitud, a `MARKETPLACE_ADMIN_EMAIL`. Es opcional y se lee en `vendure-config.ts`, que lo pasa a `createCalzarteEmailHandlers`.
- **Diseño:** las cinco plantillas usan los mismos bloques y logos que los correos de ECOMM-87 y ECOMM-97.
- **Diálogo de sesión:** `useLoginRequired('quote')` en Mayorista B2B muestra «Inicia sesión para cotizar»; la compra al detal no cambia.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `transactional-emails`: correos del registro y del estado de talleres.
- `storefront-shopping`: aviso de sesión para cotizar.

## Impact
- **Servidor:**
  - `notifications/{email-handlers,email-content,email-format}.ts` y `vendure-config.ts`;
  - `.env.example`;
  - las 5 plantillas en `static/email/templates/seller-*`;
  - la prueba `test/transactional-emails.test.cjs`.
- **Tienda:**
  - `authentication/login-required.tsx`, sus mensajes y `catalog/components/product-card.tsx`;
  - la prueba `tests/shopping/login-required.test.mjs`.
- **Producción:** definir `MARKETPLACE_ADMIN_EMAIL` en `server.env` para recibir los avisos.
