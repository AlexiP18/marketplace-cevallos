## Eventos
- **Registro:** `SellerRegisteredEvent` dispara `seller-registration-received` (al taller) y `seller-registration-admin` (al administrador). Solo cuando el perfil queda `PENDING_APPROVAL`; un alta activa desde el dashboard no es una solicitud.
- **Cambios de estado:** `SellerProfileStatusChangedEvent`, que ya publican `approve`, `reject` y `suspend`, dispara un correo según el estado nuevo:
  - `ACTIVE` → `seller-approved` (también al reactivar);
  - `REJECTED` → `seller-rejected`;
  - `SUSPENDED` → `seller-suspended`.
- **Motivo:** viene de `rejectionReason`; si está vacío se escribe «Sin motivo indicado.».

## Destinatario del administrador
- **Configuración:** `MARKETPLACE_ADMIN_EMAIL` se lee en `vendure-config.ts`, igual que el resto del entorno, y se valida al arrancar. `createCalzarteEmailHandlers({ adminNotificationEmail })` crea el manejador con ese destinatario.
- **Sin dirección:** el filtro descarta el evento, así que no se envía nada ni se registra un error.
- **Pruebas:** `calzarteEmailHandlers` (sin destinatario) sigue disponible.

## Plantillas
- **Origen:** se generaron con el marcado de `seller-proof-review`: encabezado con logo, título, texto, tabla de datos (una fila por dato), botón y notas. Los marcadores son los de RGE (`{{variable}}`, `https://calzarte.invalid/var/actionUrl`).
- **Pruebas:** la de plantillas exige el logo, el isotipo y que el asunto coincida con el `<title>`.

## Diálogo
`LoginRequiredDialog` recibe `purpose` (`buy` por defecto o `quote`): con `quote` cambia el título, el texto y el ícono. La regla sigue en el servidor (`wholesaleQuoteEligibility`); el diálogo solo invita a iniciar sesión.
