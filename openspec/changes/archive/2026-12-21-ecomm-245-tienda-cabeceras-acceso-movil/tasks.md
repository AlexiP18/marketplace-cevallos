## 1. Encabezados

- [x] 1.1 Medida de la foto (`shoe-box.ts`) y su lectura con `sharp`, con caché, tiempo límite y servidores admitidos.
- [x] 1.2 Percha de `/collection/<categoría>` y sus subcategorías, con miga, oración de cifras y estado sin modelos.
- [x] 1.3 Percha de `/search` con un zapato por categoría.
- [x] 1.4 Plano de Cevallos en `/workshops` con las calles que tienen talleres.
- [x] 1.5 Salen `PageHero`, `FluidExpandingGrid` y `fluid-grid-layout.ts`.

## 2. Acceso

- [x] 2.1 `/sign-in` como etiqueta de caja, con cajas de modelos reales en escritorio.
- [x] 2.2 `/forgot-password` y `/reset-password` con la misma etiqueta, título principal y textos en los tres idiomas.
- [x] 2.3 Conservar lo escrito antes de cargar, no enviar la contraseña en la dirección y, si un envío anterior a la carga tiene un error, volver a la página con su mensaje (ingreso, registro, olvidé y restablecer).

## 3. Uso en el celular

- [x] 3.1 Barra de menús sin encimarse con idioma, tema y sonido.
- [x] 3.2 Campos, listas, pestañas y botones de 44 px con pantalla táctil; enlaces de 24 px o más; textos de 12 px o más; campos con letra de 16 px en tabletas táctiles.
- [x] 3.3 Pestañas de la cuenta con señal de que hay más y la activa a la vista.
- [x] 3.4 Carrito y carrito lateral: filas más bajas y fotos completas.
- [x] 3.5 Panel «Elegir talla» bajo el encabezado; WhatsApp en un renglón en las tarjetas.
- [x] 3.6 Inicio: rueda de fotos sin encimarse con el botón y textos según el tipo de puntero.
- [x] 3.7 Ícono de reemplazo cuando una foto no carga en tarjetas, ficha, carrito y pedidos; la rueda del inicio y la vitrina del taller omiten ese modelo.

## 4. Documentación y verificación

- [x] 4.1 `DESIGN.md`, `docs/architecture.md` y nota de actualización de la tienda.
- [x] 4.2 Pruebas de la tienda, tipos, ESLint, `upgrade:validate`, `spec:validate` y build de producción.
- [x] 4.3 Copia aislada a 320, 360, 382, 385, 390, 594, 669, 951, 1280 y 1440 px, en claro y oscuro: sin desborde, axe sin hallazgos, teclado y «reducir movimiento».
