---
type: minor
areas:
  - seller
---

## Intent

ECOMM-95 cambia el registro público de talleres:
- «Institución financiera» es un selector con buscador de las instituciones activas del marketplace;
- DeUna y Peigo se pueden declarar como modalidades de pago;
- la cuenta secundaria pide titular y cédula o RUC;
- las redes sociales aceptan «@usuario» o el enlace sin https.

También corrige el envío prematuro del formulario al llegar al paso 4.

## Invariants

- El servidor decide:
  - exige una institución activa y guarda su nombre del catálogo;
  - normaliza las redes al enlace completo;
  - valida las billeteras (`DEUNA`, `PEIGO`).
- La tienda solo hace una vista previa de esas reglas.
- Declarar una billetera no habilita el cobro: el checkout sigue usando las billeteras configuradas en «Cobros».
- `PaymentModalitiesInput.billeterasDigitales` es opcional en la API. Al editar, si se omite, se conservan las declaradas.

## Integration guidance

- **Props:** `SellerRegistrationForm` ahora recibe `institutions: string[]`, y `PaymentsStep` también. La página las carga con `getFinancialInstitutionNames()` (`'use cache'`, etiqueta `financial-institutions`).
- **Formulario:**
  - `SellerFormData` añade `billeterasDigitales`;
  - `primaryBankName` empieza vacío;
  - el paso 1 valida las redes y el WhatsApp.
- **Botones:** «Siguiente» y «Completar registro» llevan claves distintas; no se deben fusionar en un solo botón.
- **Mensajes:** se eliminaron `socialHandlePlaceholder` y las etiquetas `secondary*` (la cuenta secundaria usa las de la principal). Se añadieron claves de redes, institución y billeteras en es/en/de.

## Verification

- Ejecutar `npm test` (`tests/seller/registration.test.mjs`) y `npm run upgrade:validate`.
- En `/seller-registration`:
  1. escribir `@tutienda` en Instagram y avanzar;
  2. buscar «produccion» en la institución;
  3. elegir solo DeUna;
  4. marcar la cuenta secundaria vacía y comprobar sus errores.
