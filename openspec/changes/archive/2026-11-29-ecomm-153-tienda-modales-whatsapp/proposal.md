## Why
ECOMM-153: https://linear.app/joel-penaloza/issue/ECOMM-153

- El modal «Tu comprobante fue rechazado» no seguía la estructura de cabecera, cuerpo y pie de los demás modales.
- En «Mide tu pie», «No se fabrica» confundía. Cuando el número no estaba, el comprador no tenía cómo preguntar al taller.
- Al elegir una opción, las de otras filas sin existencias quedaban bloqueadas hasta usar «Limpiar selección».
- En el pago, el comprador solo podía coordinar por WhatsApp de forma general.

## What Changes
- **Comprobante rechazado:**
  - cabecera fija con icono, título, descripción y cerrar;
  - cuerpo desplazable;
  - pie con una indicación y «Cerrar».
- **Mide tu pie:**
  - la tabla dice «Sin stock» en lugar de «No se fabrica»;
  - si el número no está en el producto o está agotado, un bloque con el botón «Preguntar por WhatsApp» y el mensaje ya escrito, con el producto y el número;
  - la ficha pasa el contacto del taller (`getProductWhatsappContacts`).
- **Opciones de la ficha:**
  - un segundo clic, o Espacio o Intro, en la opción elegida la quita (`toggleOption`) y libera las de las otras filas; también se quita de la URL;
  - «Limpiar selección» lleva un icono.
- **Pago (paso 5):** bajo «Coordinar por WhatsApp», tres botones con el mensaje ya escrito: «Solicitar más tiempo» (con el plazo, si lo hay), «Solicitar una rebaja» y «Pedir ayuda».

## Impact
Solo la tienda: sin cambios de API ni de esquema.
