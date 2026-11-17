## Why
ECOMM-85: https://linear.app/joel-penaloza/issue/ECOMM-85

- La tienda solo tenía cuatro preguntas fijas al final de la ficha del producto.
- No había un lugar con las dudas frecuentes de compradores y talleres, ni con los contactos de soporte técnico.

## What Changes
- **Plugin `support`:**
  - preguntas frecuentes (`support_faq`) para compradores (`BUYER`) o talleres (`SELLER`), con tema, orden y estado publicada u oculta;
  - contactos de soporte (`support_contact`, una sola fila): correo, teléfono (celular o fijo de Ecuador), WhatsApp (celular) y horario.
  - La migración carga 10 preguntas para compradores y 8 para talleres, que describen el funcionamiento actual. No carga contactos: los define el superadministrador.
- **Shop API pública:** `supportFaqs(audience)`, solo las publicadas, y `supportContact` (null si no hay correo, teléfono ni WhatsApp).
- **Admin API:**
  - cualquier administrador lee las preguntas publicadas y los contactos;
  - solo el superadministrador lista todas, crea, edita, oculta, ordena y borra, y guarda los contactos.
- **Dashboard «Multivendedor → Ayuda y soporte»:**
  - el superadministrador ve un editor de contactos y de preguntas (por público);
  - los almacenes ven las preguntas de talleres y los contactos, en solo lectura.
- **Tienda `/help` «Ayuda y soporte»:**
  - preguntas por tema para compradores y para talleres;
  - tarjeta de soporte técnico con enlaces de correo, llamada y WhatsApp, y el horario, solo si hay contactos;
  - enlaces desde la barra superior, el menú del celular, el pie de página y las preguntas de la ficha.
- El contenido de las preguntas se escribe en español. Los textos de la página están en es/en/de.

## Capabilities
### New Capabilities
- `support-center`: preguntas frecuentes y contactos de soporte técnico.
### Modified Capabilities
Ninguna.

## Impact
- **Servidor:**
  - `plugins/support` (reglas puras, entidades, servicio, API y dashboard);
  - migración `1791777500000-support-center`;
  - `vendure-config.ts`, `superadmin-scope.ts` (`/support`) y `tsconfig.dashboard.json`;
  - prueba `test/support.test.cjs`.
- **Storefront:**
  - feature `support` (registrada en `eslint.config.mjs` y `.upgrades/areas.json`) y ruta `app/[locale]/help`;
  - barra, menú, pie y ficha del producto;
  - prueba `tests/support/support.test.mjs`.
