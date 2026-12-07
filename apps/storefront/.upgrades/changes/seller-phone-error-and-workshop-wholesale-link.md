---
type: patch
areas:
  - seller
---

## Intent

ECOMM-198: en `/seller-registration`, el error «El celular … ya está registrado para otro taller» lleva al paso y al campo del celular repetido. La página del taller ya no muestra el enlace al catálogo mayorista, porque la misma página ya lista el catálogo del taller.

## Invariants

- El servidor escribe el número con espacios («097 465 4654»); se compara por los últimos nueve dígitos contra el celular del negocio, el WhatsApp, el tributario y el del administrador.
- Sin coincidencia, el error sigue marcando el celular del negocio, como antes.
- El color de acento del taller se ve como franja al pie de la cabecera; el campo `showWholesaleLink` sigue en la API, pero la tienda no lo pide ni lo usa.

## Integration guidance

- `serverErrorField` en `features/seller/registration/form-errors.ts` lee el número completo con espacios, paréntesis, puntos o guiones.
- `routes/detail-page.tsx` ya no importa `LayoutGrid`; la clave `Workshops.wholesaleCatalog` se quitó de es, en y de.

## Verification

- `tests/seller/ecomm198.test.mjs`.
- En el navegador: registrar un taller con el celular tributario de otro taller y pulsar «Completar registro de almacenista»: se abre el paso 2 con el foco en «Celular tributario».
