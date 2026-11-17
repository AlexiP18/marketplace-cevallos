## Implementation
- [x] 1.1 `SocialLinks.googleMaps` con validación de dominios de Google Maps.
- [x] 1.2 Campo en «Mi almacén», en la edición y el alta del superadministrador, y en el detalle del vendedor.
- [x] 1.3 Enlace «Ver en Google Maps» en la página del taller.
- [x] 1.4 Corrección del logo al guardar «Mi almacén» (ECOMM-68).
- [x] 1.5 Pruebas, tipos, lint, builds y validación de OpenSpec.
- [x] 1.6 Publicar MR y registrar evidencia en ECOMM-76 (MR !29).

## Evidence
- 1.1: `test/google-maps.test.cjs` (2 pruebas). Admin API como jorgito: `https://evil.com/maps` se rechaza con el mensaje de dominios; un enlace de `google.com/maps` se guarda y la Shop API lo devuelve.
- 1.2: navegador, «Mi almacén» de Nike:
  - el campo y su ayuda aparecen;
  - un enlace inválido muestra el error;
  - uno válido muestra «Datos guardados».
- 1.3: `tests/seller/workshop-contact.test.mjs`. En `/es/workshops/nike`, a 1366 y 390 px, aparece «Ver en Google Maps» bajo la dirección, con `target="_blank"` y `rel="noopener noreferrer"`, sin desplazamiento horizontal.
- 1.4: `test/seller-profile-update.test.cjs`: reenviar el logo actual no lo revalida, y un logo nuevo inválido se rechaza. Antes de la corrección, guardar «Mi almacén» mostraba «Selecciona una imagen válida para el logo».
- 1.5: servidor 163 pruebas, `tsc` y `check-types:dashboard`; storefront 70 pruebas, `check-types` y `lint`; builds; `npm run spec:validate`.
- No verificado: dispositivo físico. Producción sin desplegar.
