## Implementación
- [x] 1.1 Constructor común de enlaces de WhatsApp con la bandeja local opcional.
- [x] 1.2 Bandeja local con chats por número, API JSON y vaciado.
- [x] 1.3 Variable documentada en `.env.example`, scripts `dev:whatsapp` y datos fuera de Git.

## Verificación
- [x] 2.1 Pruebas, ESLint, tipos, build y `upgrade:validate` de la tienda.
- [x] 2.2 Bandeja revisada en Chromium (Playwright): con mensajes, vacía, en modo oscuro y a 382 px sin desborde.
- **Pendiente (2.3):** Prueba de punta a punta: con `next dev` reiniciado, tocar un botón de WhatsApp de la tienda y ver el mensaje en la bandeja.
