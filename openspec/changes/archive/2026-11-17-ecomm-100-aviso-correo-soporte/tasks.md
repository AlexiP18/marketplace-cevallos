## Implementation
- [x] 1.1 `SellerRegistrationNotifier` y `SellerRegistrationAdminNoticeEvent`; `SupportPlugin` exporta `SupportService`.
- [x] 1.2 Quitar `MARKETPLACE_ADMIN_EMAIL` del código, `.env.example` y la documentación.
- [x] 1.3 Pruebas y verificación local con Mailpit (con y sin correo de soporte).
- [x] 1.4 Checks completos y MR (despliegue y evidencia en ECOMM-100 tras el merge).

## Evidence
- **Local con Mailpit:**
  - con el correo de soporte vacío, «Taller Aviso sin» recibió solo «Recibimos la solicitud», sin aviso ni error;
  - con `soporte@calzarte.local`, «Taller Aviso con» recibió su correo y soporte recibió «Nueva solicitud de taller: Taller Aviso con».
- **Checks:**
  - servidor: 233 pruebas;
  - tipos del servidor, del dashboard y de la tienda;
  - build del servidor;
  - `deployment-checks` (13);
  - `spec:validate`.
