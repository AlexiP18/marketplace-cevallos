---
type: patch
areas:
  - seller
---

## Intent

ECOMM-197: en `/seller-registration`, el mensaje de error de un campo se quita al salir del campo una vez corregido (antes quedaba hasta el siguiente «Siguiente»). En el inicio, el carrusel de talleres ya no tiene botón de pausa.

## Invariants

- Solo se vuelve a validar al salir de un campo que ya muestra un error; salir de un campo sin error no muestra errores nuevos.
- Un valor que el servidor rechazó (calificación JNDA, cuenta bancaria, slug, celular o RUC ya registrados) conserva su error hasta que se cambie.
- El carrusel se sigue deteniendo con el mouse encima, con el foco del teclado y al mantenerlo pulsado; con «reducir movimiento» no se anima.

## Integration guidance

- `shouldRevalidateOnBlur` en `features/seller/registration/form-errors.ts`. El formulario escucha `onBlur` en el `<form>` y toma el nombre del campo del atributo `data-field` que pone `FormControl`.
- Después de cada `form.setError` por un error del servidor, `rememberRejected` guarda el valor rechazado.
- `WorkshopCarousel` ya no recibe `labels.pause` ni `labels.play`; las claves `Workshops.carousel.pause` y `play` se quitaron de es, en y de.

## Verification

- `tests/seller/ecomm197.test.mjs` y `tests/seller/workshop-carousel.test.mjs`.
- En el navegador: dejar vacío «Nombre comercial», pulsar «Siguiente», escribir un nombre y salir del campo: el error desaparece.
