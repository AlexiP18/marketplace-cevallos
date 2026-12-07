## Why
En desarrollo, los talleres y clientes de prueba tienen celulares inventados. Un botón de WhatsApp de la tienda abre `wa.me` con un número que no existe, y no se puede revisar el mensaje que recibiría el almacenista (ECOMM-194).

## What Changes
- Bandeja local de WhatsApp, parecida a Mailpit: `npm run dev:whatsapp`, en `http://localhost:8026`. Muestra cada mensaje con su número, texto y hora, agrupado por número.
- Constructor común `src/lib/whatsapp-link.mjs` para los enlaces de WhatsApp de la tienda. Con `NEXT_PUBLIC_WHATSAPP_URL` apuntando a esta computadora, los enlaces abren la bandeja; sin la variable, `wa.me`.

## Capabilities
Sin capacidades funcionales nuevas ni modificadas (`skip_specs: true`): es una herramienta de desarrollo. En producción los enlaces siguen yendo a `wa.me` con el mismo número y el mismo mensaje.

## Impact
- `apps/storefront/scripts/whatsapp-inbox.mjs`, `src/lib/whatsapp-link.mjs`.
- `features/checkout/whatsapp-pay-link.tsx`, `features/seller/workshops/contact.ts`, `features/support/contact-links.ts`.
- Tres pruebas que cargan esos módulos desde una URL `data:` resuelven el import nuevo; sus aserciones no cambian.
- La prueba de ECOMM-123 que buscaba la plantilla `wa.me` en `whatsapp-pay-link.tsx` comprueba ahora la llamada a `whatsappHref` y el enlace que produce.
