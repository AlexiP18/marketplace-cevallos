## Validación de la cédula y el RUC
- `validateEcuadorId` existe en el servidor (`plugins/shared/ecuador-id.ts`) y en la tienda (`lib/ecuador-id.ts`). Una prueba de la tienda compara ambas implementaciones con los mismos casos.
- **Reglas comunes:** 10 o 13 dígitos (se aceptan espacios, puntos y guiones al escribir) y provincia 01–24 o 30.
- **Cédula:** tercer dígito de 0 a 5 y módulo 10.
- **RUC:**
  - persona natural: cédula y establecimiento distinto de 000;
  - sociedad pública (tercer dígito 6): módulo 11 con coeficientes 3,2,7,6,5,4,3,2 y establecimiento distinto de 0000;
  - sociedad privada (9): módulo 11 con coeficientes 4,3,2,7,6,5,4,3,2 y establecimiento distinto de 000.
- El registro de vendedores conserva su propio validador de RUC con sus mensajes. No se unificó para no cambiar ese flujo; queda pendiente si se toca.
- **Dónde se valida:**
  - `Customer.identificacion` tiene `validate`, que Vendure aplica en la Admin API y en `updateCustomer`;
  - Vendure no valida los campos personalizados de `RegisterCustomerInput`, así que `CustomerPhoneInterceptor` valida y normaliza la identificación en el registro y en la actualización de la tienda.

## Celular obligatorio
- `CustomerPhoneInterceptor`:
  - exige el celular en `registerCustomerAccount`;
  - rechaza vaciarlo en `updateCustomer` (o `updateActiveCustomer`);
  - deja pasar las actualizaciones que no lo envían.
- `updateCustomer` también existe en la Admin API. El interceptor solo actúa si el esquema es el de la tienda, que es el único con `registerCustomerAccount`.

## Compra mayorista
- Se marca la línea, no el pedido.
  - Vendure separa las líneas de una misma variante cuando sus campos personalizados difieren: el par al detal y la curva quedan en líneas distintas.
  - Si el cliente quita las curvas, el carrito vuelve a ser al detal y no se pide la identificación.
- `OrderLine.curvaMayorista` es `public: false` y `readonly`: solo la escribe `WholesalePurchaseService`, que ignora los campos que envíe el cliente.
- **`addWholesaleItemsToOrder`** (`UpdateOrder` + `Owner`, en transacción):
  - valida la curva (1–12 variantes distintas, 1–12 pares por talla, total 6 o 12);
  - exige sesión de cliente con identificación válida;
  - agrega las líneas con la marca.
- `reserveMarketplaceCheckout` llama a `assertCheckoutAllowed` antes de encolar la reserva. El paso a `ArrangingPayment` solo ocurre por esa cola.
- **Tienda:**
  - Antes de llamar a la mutación, `addCatalogItems(…, "b2b")` comprueba la identificación con `getCustomerContact`. Si falta, devuelve `requiresIdentification`.
  - La tarjeta muestra `IdentificationPrompt`, que valida, guarda (`saveCustomerIdentification`) y vuelve a agregar la misma curva.
  - Si el servidor rechaza la curva, su mensaje se muestra tal cual.
- El esquema tipado de la tienda es el de la demo de Vendure y no tiene estos campos. Las consultas nuevas usan `parse`, como en cambios anteriores.
