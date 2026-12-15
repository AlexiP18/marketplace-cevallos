---
type: minor
areas:
  - account
---

## Intent

ECOMM-228: el cliente sube una foto de perfil desde «Perfil», la encuadra en un círculo (arrastre o flechas, zoom y giro) y se guarda recortada a 320 px. El registro suma íconos en los campos, una marca de correo con formato válido, el aviso del tratamiento de datos y un botón con indicador de carga, al estilo «Split Sign-up».

## Invariants

- La foto original no sale del navegador; se envía solo el recorte (hasta 512 KB). El servidor valida tipo, firma, tamaño y medidas, y la guarda como WebP de 320 px sin metadatos.
- La marca del correo solo revisa el formato: la tienda no consulta si un correo ya tiene cuenta.
- El botón de registro no se deshabilita mientras envía; un segundo envío se ignora.

## Integration guidance

- Shop API: `activeCustomerAvatar`, `updateActiveCustomerAvatar(image)` y `removeActiveCustomerAvatar`, en `features/account/avatar/actions.ts` (con `parse`, fuera del esquema tipado).
- `features/account/avatar/avatar-crop-model.mjs` tiene el cálculo del recorte; `profile-photo.tsx`, la tarjeta.
- Textos nuevos: `Account.photo*` y `Auth.emailLooksValid`, `Auth.dataNotice`.

## Verification

- `tests/account/avatar-ecomm228.test.mjs`, tipos, ESLint y `npm run upgrade:validate`.
- En el navegador: elegir una foto, moverla con flechas, girarla y guardarla; un GIF muestra el error de tipo.
