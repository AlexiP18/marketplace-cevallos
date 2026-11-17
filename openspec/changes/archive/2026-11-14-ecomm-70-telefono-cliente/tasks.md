## Implementation
- [x] 1.1 Validación y formato del celular en Vendure para el registro y la actualización del cliente, con pruebas.
- [x] 1.2 Campo de teléfono del registro de clientes con formato, ayuda y validación en la tienda.
- [x] 1.2b Ejemplos del formulario de registro traducidos (correo, nombre y apellido), sin «John» ni «Doe».
- [x] 1.3 Pruebas, tipos, lint, builds y validación de OpenSpec.
- [x] 1.4 Verificación en vivo (API y navegador).
- [x] 1.5 Publicar MR y registrar evidencia en ECOMM-70.

## Evidence
- 1.1: `test/customer-phone.test.cjs` (3 pruebas). En la Shop API local:
  - `+1 (555) 000-0000` se rechaza con «El celular debe tener 10 dígitos, empezar con 09…»;
  - `0962646958` se guarda como `096 264 6958` (la cuenta de prueba se eliminó después).
- 1.2: `tests/seller/customer-phone.test.mjs` y `tests/seller/registration.test.mjs`. Navegador a 390 px en `/es/register`:
  - escribir `09626469581234` deja `096 264 6958`;
  - con `096 26`, al enviar se muestra el error junto al campo y no se registra.
- 1.3: servidor 144 pruebas, `tsc`, `npm run build -w server`; storefront 58 pruebas, `check-types`, `lint`, `npm run build -w storefront`; `npm run spec:validate`.
- 1.2b: `/es/register` muestra «tu@correo.com», «María» y «Sánchez»; `/en/register`, «you@example.com», «Jane» y «Smith». El archivo sale de la línea base de textos sin traducir.
- No verificado: dispositivo físico. Producción sin desplegar.
- 1.5: MR !23 (https://gitlab.com/developer_joelpp/marketplace-cevallos/-/merge_requests/23) y evidencia registrada en Linear. Archivar no equivale a desplegar: la entrega se comprueba en el job de producción.
