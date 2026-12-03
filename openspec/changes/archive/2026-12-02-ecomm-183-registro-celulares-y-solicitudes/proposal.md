## Why
ECOMM-183: https://linear.app/joel-penaloza/issue/ECOMM-183

Un taller podía registrarse con el celular de otro taller. Los textos legales repetían «(en adelante, «el GAD Municipal de Cevallos»)», que confundía. El superadministrador no se enteraba de las solicitudes nuevas sin abrir Vendedores, y en la tabla las pendientes se veían igual que las demás.

## What Changes
- **Registro y edición del taller:** ningún celular (negocio, tributario, administrador y WhatsApp) puede ser de otro taller no rechazado. Al editar solo se comprueban los celulares que cambian.
- **Textos legales:** el responsable se nombra «Gobierno Autónomo Descentralizado Municipal del Cantón Cevallos (GAD Municipal de Cevallos)», sin «en adelante». Los cuatro documentos pasan a la versión 2.
- **Dashboard del superadministrador:** un modal avisa de las solicitudes pendientes al entrar (una vez por inicio de sesión) y cuando llega una nueva con el dashboard abierto (cada 15 s).
- **Vendedores:** las filas pendientes tienen fondo y borde de aviso, y la etiqueta «Pendiente de aprobación» con un reloj.

## Impact
- Sin migraciones. Las aceptaciones de la versión 1 se conservan; un registro que llegue con la huella anterior pide recargar.
- Código: `multivendor/bank-accounts.ts`, `seller-registration.service.ts`, `seller-profile.service.ts`, `legal/seller-legal-documents.ts`, `dashboard/pending-registrations-notice.tsx`, `dashboard/seller-profile-list.*`.
