## Implementation
- [x] 1.1 Rechazo de compras mayoristas en el servidor y bloqueo de carritos con curvas.
- [x] 1.2 Mayorista B2B solo cotiza en la tienda; botón de WhatsApp en la ficha.
- [x] 1.3 Textos, preguntas frecuentes (migración), pruebas, tipos, lint y validación de OpenSpec.
- [x] 1.4 Publicar MR y registrar evidencia en ECOMM-91 (MR !44).

## Evidence
- **Servidor:**
  - 219 pruebas: `customer-identity.test.cjs` actualizada y `wholesale-quote-faqs.test.cjs` nueva;
  - `tsc --noEmit`.
- **API local** (María, con sesión): `addWholesaleItemsToOrder` responde «Las compras al por mayor se cotizan por WhatsApp con cada taller. Para comprar, usa «Compra al detal».» y el carrito sigue en 0 pares.
- **Migración local:** aplicada (`WholesaleQuoteFaqs1791777600000`); las dos respuestas cambiaron.
- **Tienda:** 111 pruebas, `check-types` y ESLint.
- **Capturas:**
  - ficha de «Zapatilla Aero»: bloque de Wonderland con «Consultar por WhatsApp» debajo del botón de compra;
  - catálogo Mayorista B2B: «Armar curva», el aviso de cotización y WhatsApp, sin «Añadir curva».
- **No verificado:** el texto «Cotizar curva por WhatsApp» con una curva armada en el navegador (el panel de la curva se abre con un clic). Lo cubre la prueba.
- Sin desplegar.
