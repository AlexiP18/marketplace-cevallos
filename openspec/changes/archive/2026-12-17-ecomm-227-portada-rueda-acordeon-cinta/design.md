## Context

La portada usa la caché de Next (`'use cache'`). Barajar en el servidor dejaría el mismo orden durante horas.

## Decisions

- **Barajar en el navegador.** El servidor guarda un grupo de hasta 30 modelos con foto; `HeroWheel` lo baraja al montar. Hasta entonces la rueda queda vacía y la apertura usa el orden nuevo.
- **Sin GSAP.** La rueda reproduce el componente original con `requestAnimationFrame` y la Web Animations API, sin sumar unos 70 KB a la tienda.
- **Desplazamiento libre.** El original anulaba el desplazamiento sobre la sección. Aquí las escuchas son pasivas: la rueda gira mientras la página se mueve.
- **Teclado.** Solo la primera copia de cada foto recibe el foco; al enfocarla, la rueda visible la lleva a la vista. `overflow: clip` evita que el navegador desplace la sección al enfocar.
- **Acordeón con datos del catálogo.** Cada categoría usa `getCollectionHero` (ya en caché): primera foto, modelos y precio más bajo.

## Risks / Trade-offs

- Sin JavaScript no hay fotos en la rueda; el título y el botón sí se muestran.
- Las fotos se piden cuadradas al servidor de imágenes; una foto muy alargada queda con márgenes blancos.
