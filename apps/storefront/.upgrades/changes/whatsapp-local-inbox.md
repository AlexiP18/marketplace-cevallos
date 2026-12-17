---
type: minor
areas:
  - checkout
  - seller
  - support
  - tooling
---

## Intent

ECOMM-194: en desarrollo, los talleres y clientes de prueba tienen celulares inventados. Una bandeja local de WhatsApp,
parecida a Mailpit, muestra el mensaje que recibiría cada número cuando se toca un botón de WhatsApp de la tienda.

## Invariants

- Sin `NEXT_PUBLIC_WHATSAPP_URL`, todos los enlaces van a `https://wa.me`, igual que antes.
- La variable solo cuenta si apunta a esta computadora (`localhost`, `127.0.0.1` o `[::1]`). Cualquier otro valor se
  ignora y el enlace sigue yendo a `wa.me`, para que un valor equivocado en producción no desvíe los mensajes.
- La bandeja escucha solo en `127.0.0.1` y guarda los mensajes en `.whatsapp-inbox/`, fuera de Git.

## Integration guidance

- Un enlace de WhatsApp nuevo se arma con `whatsappHref(number, message?)` de `src/lib/whatsapp-link.mjs`, no con
  `https://wa.me` escrito a mano. Lo usan `whatsapp-pay-link.tsx`, `seller/workshops/contact.ts` y
  `support/contact-links.ts`.
- Las pruebas que transpilan `contact.ts` o `contact-links.ts` y los cargan desde una URL `data:` reemplazan el import
  relativo de `whatsapp-link.mjs` por su ruta de archivo.
- Para usarla: `npm run dev:whatsapp` (puerto 8026; otro con `WHATSAPP_INBOX_PORT`) y
  `NEXT_PUBLIC_WHATSAPP_URL=http://localhost:8026` en `.env.local`; después, reiniciar `next dev`.
- `GET /api/messages` devuelve los mensajes en JSON y `DELETE /api/messages` vacía la bandeja, para pruebas de
  Playwright.

## Verification

- `npm test`, ESLint, tipos, build y `npm run upgrade:validate`.
- Con la bandeja en marcha, tocar «Coordinar por WhatsApp» en el pago y ver el mensaje en el chat del número del taller.
