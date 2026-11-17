## Implementation
- [x] 1.1 Manejadores y contenido de los correos de talleres; `MARKETPLACE_ADMIN_EMAIL` en la configuración.
- [x] 1.2 Cinco plantillas con el diseño de los correos existentes.
- [x] 1.3 Diálogo «Inicia sesión para cotizar» en Mayorista B2B.
- [x] 1.4 Pruebas y verificación local con Mailpit y el navegador.
- [x] 1.5 Checks completos, MR y evidencia en ECOMM-99.

## Evidence
- **Local con Mailpit:** dos talleres registrados por la Shop API, uno aprobado y luego suspendido, y el otro rechazado. Llegaron 7 correos, cada uno a su destinatario:
  - «Recibimos la solicitud», a cada taller;
  - «Nueva solicitud de taller», al administrador, con el botón a `/dashboard/seller-profiles/<id>`;
  - «… ya vende en CalzArte»;
  - «… no fue aprobada», con el motivo;
  - «Suspendimos la cuenta …».
- **Navegador:** sin sesión, en Mayorista B2B, «Consultar por WhatsApp» muestra «Inicia sesión para cotizar».
- **Checks:**
  - servidor: 233 pruebas;
  - tienda: 126 pruebas;
  - tipos del servidor, del dashboard y de la tienda;
  - lint;
  - builds del servidor y de la tienda (95 páginas);
  - `spec:validate` y `upgrade:validate`.
