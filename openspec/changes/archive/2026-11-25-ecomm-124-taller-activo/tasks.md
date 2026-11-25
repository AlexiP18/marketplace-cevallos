## Implementation
- [x] 1.1 Inicio de sesión del dashboard según el estado del taller, con el motivo.
- [x] 1.2 Rechazar o suspender cierra las sesiones; migración para las sesiones abiertas.
- [x] 1.3 `actor()` de bodega exige un taller activo.
- [x] 1.4 Registro público sin `logoAssetId` y sin confirmar correos existentes.
- [x] 1.5 Límite de intentos por identificador, con topes globales.
- [x] 1.6 Pruebas, compilación y prueba en local.

## Evidence
- **API local:**
  - Taller pendiente «Calzados Prueba Noventa», de prueba y con la contraseña cambiada localmente: el inicio de sesión responde «Tu taller todavía está en revisión. Te avisaremos por correo cuando lo aprobemos.»
  - Tras aprobarlo, entra y `activeAdministrator` responde.
  - Tras suspenderlo, la misma sesión recibe HTTP 401 y un nuevo inicio de sesión responde «Tu taller está suspendido. Escríbenos desde Ayuda y soporte.»
  - El taller se volvió a dejar en `PENDING_APPROVAL`.
  - Once intentos de inicio de sesión fallidos con el mismo usuario: del 1 al 10, `InvalidCredentialsError`; el 11, «Demasiados intentos…». Otro usuario sigue con `InvalidCredentialsError`.
  - La migración `RevokeInactiveSellerSessions1791778600000` corrió.
- **Pruebas:** `test/seller-lifecycle-security.test.cjs` (4) y `seller-registration` (actualizada), en verde. El conjunto completo del servidor tiene las mismas dos fallas de entorno de siempre: `CORS_ORIGINS` y Redis.
- **Compilación:** `npm run build -w server` correcta.
