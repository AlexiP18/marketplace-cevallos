## Implementation
- [x] 1.1 Catálogo mayorista sin precios y aviso de negociación directa.
- [x] 1.2 Cotización con sesión y cédula o RUC; mensaje de la curva sin precios.
- [x] 1.3 Textos, preguntas frecuentes (migración), pruebas, tipos, lint, builds, nota de actualización y OpenSpec.
- [x] 1.4 Publicar MR y registrar evidencia en ECOMM-93 (MR !46).

## Evidence
- **Tienda:**
  - 117 pruebas (`tests/catalog/wholesale-no-prices.test.mjs`, más las de ECOMM-83 y ECOMM-91 actualizadas);
  - `check-types`, ESLint y `upgrade:validate`.
- **Servidor:**
  - prueba de la migración encadenada a ECOMM-91;
  - `tsc --noEmit`;
  - migración aplicada en local.
- **Navegador** (terminal-browser, Luis sin cédula):
  - el catálogo mayorista muestra el aviso, no tiene ningún importe y sus 19 tarjetas dicen «Precio mayorista: se negocia con el taller»;
  - «Para cotizar, registra tu cédula o RUC»;
  - al pulsar se pide la cédula; al guardar 1710034065, las 19 tarjetas muestran el enlace a WhatsApp;
  - con una curva de 6 pares el botón dice «Cotizar curva por WhatsApp», y el mensaje lleva color, capellada, suela, imagen, «Talla 28: 6 pares», «Total: 6 pares» y la pregunta por el precio mayorista, sin importes.
  - Después se dejó a Luis sin cédula, como estaba.
- Servidor: 221 pruebas. Builds: `npm run build -w storefront` (95 páginas) y `npm run build -w server`.
- Sin desplegar.
