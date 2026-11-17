## Implementation
- [x] 1.1 Enlace de pago por billetera en servidor y dashboard; QR opcional.
- [x] 1.2 Pago del pedido con el QR y el botón «Pagar con …».
- [x] 1.3 Pruebas, tipos, build y validación de OpenSpec.
- [x] 1.4 Publicar MR y registrar evidencia en ECOMM-84 (MR !37).

## Evidence
- 1.1:
  - `test/digital-wallets.test.cjs` (5 pruebas).
  - Dashboard (jorgito, Nike):
    - `http://pagar.deuna.app/…` muestra el aviso y no se guarda;
    - `https://pagar.deuna.app/cobro/nike-123` se guarda («Billeteras guardadas.»), aparece al recargar y ofrece «Probar enlace (pagar.deuna.app)».
  - Admin API: se rechazan `http`, `javascript:`, un enlace con usuario, una billetera sin QR ni enlace y una billetera repetida.
- 1.2: compra de prueba de Paola (Zapatilla Running Air de Nike, reservada).
  - `activeOrderPaymentInstructions` devuelve DeUna con `qr: null` y el enlace.
  - El panel muestra «Pagar con DeUna» (`target=_blank`, `noopener noreferrer`) y «Abre pagar.deuna.app. Después adjunta el comprobante.».
  - Con QR y enlace en DeUna y solo QR en Peigo, muestra los dos QR y un solo botón.
  - Sin desplazamiento horizontal a 1366 y 390 px.
  - Después se cancelaron el pedido y su reserva, y se dejaron las billeteras de Nike vacías, como estaban.
- 1.3:
  - servidor: 196 pruebas, `check-types`, `check-types:dashboard` y `npm run build -w server`;
  - storefront: 94 pruebas, `check-types` y `eslint`;
  - `npm run spec:validate`.
- **Hallazgo aparte, sin cambios aquí:** el paso de pago del checkout tiene un error de hidratación previo. El servidor pinta primero `standard-payment` y el navegador `bank-proof`.
- **No verificado:** abrir un enlace real de DeUna o Peigo en un teléfono, porque no hay un enlace de cobro real.
- Producción sin desplegar.
