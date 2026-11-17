## Why
ECOMM-84: https://linear.app/joel-penaloza/issue/ECOMM-84

En Cobros → «Billeteras digitales» (ECOMM-60) cada billetera exigía la imagen de su QR. DeUna y Peigo también dan un enlace de cobro que abre su app para pagar. El almacén pidió poder usar ese enlace en vez del QR, o junto con él.

## What Changes
- **Dashboard:** cada billetera (DeUna, Peigo) tiene su QR, su enlace de pago, o ambos.
  - El enlace se valida antes de guardar (`https`, sin usuario ni contraseña, hasta 500 caracteres) y se puede probar.
  - Una billetera sin ninguno de los dos no se guarda ni se ofrece.
- **Servidor:**
  - `SellerProfile.digitalWallets` admite `paymentUrl` y deja `qrAssetId` opcional. No hace falta migración porque es una columna JSON.
  - `SellerDigitalWallet.qr` y `SellerPaymentWallet.qr` pasan a ser opcionales, más `paymentUrl`.
  - Las billeteras guardadas antes (solo QR) siguen igual.
- **Pago del pedido:** el comprador ve el QR si existe y el botón «Pagar con DeUna/Peigo» si hay enlace. El botón abre otra pestaña y muestra el dominio.
- El comprobante sigue siendo obligatorio: ni el QR ni el enlace confirman el pago.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `seller-management`: billeteras digitales con QR, enlace de pago o ambos.
- `storefront-shopping`: pago con el enlace de la billetera.

## Impact
- **Servidor:**
  - `multivendor/digital-wallets.ts` (puro, también en `tsconfig.dashboard.json`);
  - `SellerProfileService`;
  - esquemas admin y de tienda;
  - `dashboard/digital-wallets.tsx`;
  - prueba `test/digital-wallets.test.cjs`.
- **Storefront:** `checkout/routes/actions.ts`, `manual-payment-panel.tsx`, mensajes es/en/de y prueba `tests/checkout/wallet-link.test.mjs`.
- **API:** `qr` deja de ser obligatorio. Sus consumidores (dashboard y checkout) se actualizan en este cambio.
