## Implementation
- [x] 1.1 Consulta pública `productWorkshopContacts` en lote, con pruebas.
- [x] 1.2 Botón en las tarjetas de listados, búsqueda, carruseles y catálogo mayorista, con mensajes es/en/de.
- [x] 1.3 Pruebas, tipos, lint, builds y validación de OpenSpec.
- [x] 1.4 Verificación en vivo (API y navegador).
- [x] 1.5 Publicar MR y registrar evidencia en ECOMM-72 (MR !25).

## Evidence
- 1.1: `test/product-whatsapp.test.cjs` (3 pruebas):
  - WhatsApp o celular según corresponda, y se respeta `showWhatsapp`;
  - un fijo o un JSON inválido no genera botón;
  - ids únicos, válidos y hasta 100;
  - consulta pública.

  Shop API local: 15 productos con su número internacional; Nike con 5 productos pasa a 0 al ocultar WhatsApp y vuelve a 5 al mostrarlo.
- 1.2: `tests/seller/workshop-contact.test.mjs`: enlace `wa.me` con mensaje codificado, rechazo de números inválidos y consulta en lote en las grillas.
- 1.3: servidor 150 pruebas, `tsc` y `check-types:dashboard`; storefront 60 pruebas, `check-types` y `lint`; `npm run spec:validate`; builds de servidor y storefront.
- 1.4: navegador por CDP a 1366 y 390 px:
  - `/es/search` muestra 12 tarjetas con 12 botones;
  - el inicio muestra 12 tarjetas con 12 botones;
  - `/es/storefront/catalogo?modo=b2b` muestra 19 tarjetas con 19 botones;
  - mensaje «Hola, Wonderland. Quiero información sobre el producto «Bailarina Chic»: …/es/product/bailarina-chic», `target="_blank"` y `rel="noopener noreferrer"`, sin desplazamiento horizontal.
- No verificado: apertura real de WhatsApp en un dispositivo físico. Producción sin desplegar.
