## Why
ECOMM-82: https://linear.app/joel-penaloza/issue/ECOMM-82

- El celular del cliente era opcional (ECOMM-70). Se pide que sea obligatorio.
- Se pide un campo para la cédula o el RUC ecuatoriano válido:
  - opcional para comprar al detal;
  - obligatorio para comprar en modo Mayorista B2B.
- Al revisarlo apareció un fallo: Vendure 3.7 llama `updateCustomer` a la actualización de la cuenta en la Shop API, y el interceptor de ECOMM-70 solo miraba `updateActiveCustomer`. El celular no se validaba al actualizar.

## What Changes
- **Celular obligatorio** en el registro y en «Mi cuenta», que ahora también permite editarlo.
  - El servidor rechaza registrarse sin celular o borrarlo.
  - Actualizar otros datos no exige reenviarlo.
- **Cédula o RUC** (campo personalizado `Customer.identificacion`), opcional en el registro y en «Mi cuenta».
  - Se valida en la tienda y en el servidor: 10 o 13 dígitos, provincia 01–24 o 30, tercer dígito y dígito verificador (módulo 10 u 11), y establecimiento del RUC.
  - Se guarda sin espacios ni guiones.
- **Mayorista B2B:**
  - El catálogo agrega las curvas con `addWholesaleItemsToOrder`, que exige cédula o RUC válidos y una curva de 6 o 12 pares.
  - Las líneas quedan marcadas (`OrderLine.curvaMayorista`, que solo marca el servidor).
  - Sin identificación, la tarjeta la pide en el mismo lugar, la guarda en la cuenta y agrega la curva.
  - `reserveMarketplaceCheckout` rechaza confirmar un carrito con curvas si el cliente ya no tiene una identificación válida.
  - La compra al detal no la pide.
- El carrito reservado tampoco admite `addItemsToOrder` ni curvas nuevas, igual que `addItemToOrder`.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `storefront-shopping`: celular obligatorio, y cédula o RUC con exigencia en la compra mayorista.

## Impact
- **Servidor:**
  - `plugins/shared/ecuador-id.ts` (puro);
  - en `plugins/marketplace`: `customer-identity.ts`, `wholesale-rules.ts`, `wholesale-purchase.service.ts`, el resolver, el plugin, `customer-phone.interceptor.ts` y `checkout-hold.interceptor.ts`;
  - migración `1791777400000-customer-identity` (dos columnas);
  - pruebas `customer-identity.test.cjs` y `customer-phone.test.cjs`.
- **Storefront:**
  - `lib/ecuador-id.ts` (puro);
  - `features/account/identity.ts`;
  - registro, «Mi cuenta» y la tarjeta mayorista (`identification-prompt.tsx`);
  - mensajes es/en/de;
  - pruebas en `tests/account`.
- **Datos:**
  - columnas nuevas, sin cambiar datos existentes;
  - los clientes sin celular siguen comprando, pero al guardar su cuenta deben indicarlo.
