## Servidor
- Vendure no valida `phoneNumber` del cliente. Por eso un interceptor de Nest normaliza `input.phoneNumber` en `registerCustomerAccount` y `updateActiveCustomer`, que solo existen en la Shop API, antes de que corra el resolver de Vendure. Otras operaciones no se tocan; por ejemplo, el teléfono de las direcciones sigue igual.
- Se registra en `MarketplacePlugin`, que ya contiene las reglas de la Shop API para el comprador (`CheckoutHoldInterceptor`). La regla de formato está en `plugins/shared/ecuador-mobile.ts`, sin dependencias del backend.
- `SellerRegistrationService.validateAndFormatEcuadorianMobile` aplica la misma regla con mensajes propios por campo. No se unificó para no cambiar esos mensajes en este cambio.

## Tienda
- `formatEcuadorianMobile` y `ECUADOR_MOBILE` se movieron a `src/lib/ecuador-mobile.ts`; `features/seller/registration/ruc.ts` los reexporta para los pasos del registro de vendedores.
- El campo no usa `maxLength`. Si se pega un número largo, `maxLength` lo recortaba antes de formatearlo; el formateador ya limita a 10 dígitos.
- Se acepta solo el formato nacional `09…`. `+593 9…` no se convierte, igual que en el registro de vendedores.
