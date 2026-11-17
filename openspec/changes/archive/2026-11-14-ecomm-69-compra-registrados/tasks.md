## Implementation
- [x] 1.1 Desactivar la compra como invitado en Vendure y adaptar la integración de reservas.
- [x] 1.2 Acciones de servidor que exigen cliente y modal para iniciar sesión o registrarse.
- [x] 1.3 Checkout sin sesión redirige a iniciar sesión.
- [x] 1.4 Pruebas, tipos, lint, builds y validación de OpenSpec.
- [x] 1.5 Verificación en vivo (API y navegador).
- [x] 1.6 Publicar MR y registrar evidencia en ECOMM-69.

## Evidence
- 1.1:
  - `npm run test:checkout-stock` pasa. El invitado recibe `GUEST_CHECKOUT_ERROR` y no puede reservar; los compradores registrados mantienen la retención, el bloqueo, la compensación y la expiración.
  - Shop API local: el invitado agrega al carrito, recibe `GUEST_CHECKOUT_ERROR` y no puede pasar a `ArrangingPayment` («without Customer details»).
- 1.2–1.3: `tests/shopping/login-required.test.mjs` (4 pruebas).
- 1.4: servidor 141 pruebas, `tsc` y `npm run build -w server`; storefront 56 pruebas, `check-types`, `lint` y `npm run build -w storefront`; `npm run spec:validate`.
- 1.5: navegador por CDP.
  - **Invitado:**
    - `/es/checkout` lleva a `/es/sign-in?redirectTo=%2Fcheckout`;
    - en la ficha de Zapatilla Aero, «Agregar al carrito» abre el modal, cuyos enlaces conservan la variante elegida;
    - en el catálogo mayorista (curva de 6 pares), «Añadir curva» abre el mismo modal, a 1366 y 390 px.
  - **Iniciar sesión desde el modal** (maria.sanchez) vuelve a `/es/storefront/catalogo?modo=b2b`.
  - **Con sesión:** «Agregado al carrito» y el pedido queda a nombre del cliente (se vació después).
- No verificado: dispositivo físico. Producción sin desplegar.
- 1.6: MR !22 (https://gitlab.com/developer_joelpp/marketplace-cevallos/-/merge_requests/22) y evidencia registrada en Linear. Archivar no equivale a desplegar: la entrega se comprueba en el job de producción.
