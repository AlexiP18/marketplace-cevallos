## Implementation
- [x] 1.1 Servicio `mailpit` en docker-compose con versión fijada y puertos locales.
- [x] 1.2 README del servidor y `.env.example`.
- [x] 1.3 Prueba local: correo de restablecimiento de contraseña recibido en Mailpit.

## Evidence
- `docker compose config` válido; Mailpit v1.32.0 en marcha (healthy).
- **Prueba:** `requestPasswordReset` de una clienta de prueba llega a Mailpit:
  - remitente `CalzArte <no-reply@calzarte.local>`;
  - asunto «Restablece tu contraseña de CalzArte»;
  - HTML compatible al 90,1 % según el chequeo de Mailpit;
  - sus enlaces responden 200 desde el host.
- **Omitido:** el chequeo de enlaces de Mailpit marca 451 en `localhost:3001` porque corre dentro del contenedor (documentado).
