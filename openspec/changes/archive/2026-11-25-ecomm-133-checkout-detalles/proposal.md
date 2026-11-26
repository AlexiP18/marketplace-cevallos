## Why
ECOMM-133: https://linear.app/joel-penaloza/issue/ECOMM-133

Ajustes del checkout pedidos por el dueño:
- «Calle y número» en un solo campo no sigue el formato de las direcciones de Ecuador.
- El paso 4 no quedaba marcado al pasar al 5.
- La cuenta bancaria solo se copiaba dato por dato.
- El error del comprobante aparecía arriba del bloque y no junto al campo. Además, la referencia y la entidad solo se veían después de adjuntar el archivo.
- El aviso de «todos los talleres» salía también con uno solo.

## What Changes
- **Dirección:** `street-address.mjs` (puro) une y separa la calle. `AddressFields` pide calle principal, número y calle secundaria, y `toAddressInput` los guarda en `streetLine1`. La dirección de un invitado se vuelve a separar.
- **Paso 4:** el indicador usa el visto, como los pasos anteriores.
- **Paso 5:**
  - `CopyButton` acepta un texto visible y la transferencia agrega «Copiar todo».
  - `ProofUpload` muestra siempre los tres campos con `*` y recibe `errors`. Cada campo muestra su error y el foco va al primero. Las reglas están en `catalog/proof-rules.mjs` y son las mismas que valida el servidor.
  - «Enviar comprobante» ya no está deshabilitado sin archivo, para que el comprador vea qué falta.
  - `allPaid` y `allProofsSent` solo se muestran con varios talleres.

## Impact
- **Solo la tienda.** Sin cambios de API ni migraciones.
- **«Mis direcciones»** conserva su formulario anterior; queda fuera de este cambio.
