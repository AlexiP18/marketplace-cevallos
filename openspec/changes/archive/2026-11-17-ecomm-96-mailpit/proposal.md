## Why
ECOMM-96: https://linear.app/joel-penaloza/issue/ECOMM-96

Se pidió probar los correos transaccionales (ECOMM-87) en el entorno local con Mailpit. Así salen por SMTP, como en producción con Mailgun, y se ven en una bandeja web sin enviarse a nadie.

## What Changes
- **Servicio `mailpit`** en `apps/server/docker-compose.yml`:
  - imagen fijada `axllent/mailpit:v1.32.0`;
  - puertos solo en `127.0.0.1`: SMTP en 1025 y web en 8025;
  - volumen `mailpit_data`, máximo 1000 mensajes.
- **Documentación** en el README del servidor y `.env.example`. El servidor ya admite SMTP por variables de entorno (`SMTP_HOST`, `SMTP_PORT`, `EMAIL_FROM`), así que no cambia código.

## Capabilities
Ninguna: herramienta de desarrollo que no cambia el comportamiento (`skip_specs: true`).

## Impact
- **Desarrollo:** `docker compose up -d mailpit` y las variables en `.env`.
- **Sin `SMTP_HOST`:** se sigue usando `/mailbox`.
- **Producción:** no cambia.
