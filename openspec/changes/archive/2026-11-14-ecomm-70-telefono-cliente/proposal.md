## Why
ECOMM-70: https://linear.app/joel-penaloza/issue/ECOMM-70

El campo de teléfono del registro de clientes acepta cualquier texto y muestra un ejemplo de Estados Unidos (`+1 (555) 000-0000`). Los clientes son de Ecuador, y el registro de vendedores ya usa el formato de celular `096 264 6958`.

## What Changes
- **Registro de clientes:**
  - el campo formatea mientras se escribe (solo dígitos, máximo 10, agrupados `09X XXX XXXX`) y muestra el ejemplo y una ayuda;
  - sigue siendo opcional; si se llena, debe ser un celular de 10 dígitos que empiece con `09`;
  - la acción de servidor de la tienda también lo valida.
- **Vendure:** `registerCustomerAccount` y `updateActiveCustomer` rechazan un teléfono que no sea un celular de Ecuador y lo guardan como `09X XXX XXXX`. Vacío lo deja sin teléfono.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `storefront-shopping`: teléfono del cliente con formato de Ecuador.

## Impact
- Servidor:
  - `plugins/shared/ecuador-mobile.ts` (módulo puro);
  - `CustomerPhoneInterceptor`, registrado en `MarketplacePlugin`;
  - prueba `test/customer-phone.test.cjs`.
- Storefront:
  - `src/lib/ecuador-mobile.ts`, compartido con el registro de vendedores (`ruc.ts` lo reexporta);
  - formulario y acción de registro;
  - mensajes es/en/de;
  - pruebas.
- Los teléfonos ya guardados no se migran. Solo se validan al cambiarlos.
