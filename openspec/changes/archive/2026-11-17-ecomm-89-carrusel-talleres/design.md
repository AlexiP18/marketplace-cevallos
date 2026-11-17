## Conteo de productos
- **Una consulta para todos los talleres** (`GROUP BY sp.slug`) en lugar de una búsqueda por taller, para que el inicio no crezca en consultas con el número de talleres.
- **Reglas:** las de `productWorkshopContacts` y el catálogo público:
  - producto activo y sin eliminar;
  - visible en el canal de la tienda;
  - con alguna variante activa en ese canal;
  - de un único taller, y ese taller activo.
- **Coincidencia con la página de cada taller:** con los datos locales, el conteo es igual al total de la búsqueda por taller (GUSMAR 2, Nike 5, El Colibrí 3, Taller de Desarrollo 2, Wonderland 3).
- **Talleres sin productos:** no aparecen en la respuesta y la tienda los muestra con «Aún sin productos».
- **Caché en la tienda:** `cacheLife('hours')` con las etiquetas `seller-profiles` y `collection`.

## Carrusel
- **Ciclo continuo:** la fila se renderiza dos veces y la animación CSS mueve el conjunto `translateX(-50%)`. Cada copia lleva un margen derecho igual al espacio entre tarjetas, así que al volver al inicio no hay salto.
- **Pocos talleres:** la fila repite los talleres hasta tener al menos seis tarjetas, para llenar pantallas anchas. La duración es de 5 s por tarjeta.
- **Accesibilidad:**
  - todas las copias son `inert`: el teclado y los lectores de pantalla recorren cada taller una vez;
  - el contenedor es una región con `aria-roledescription` traducido;
  - la animación se pausa con `:hover`, `:focus-within` o el botón (`aria-pressed`), como pide WCAG 2.2.2 para contenido en movimiento de más de 5 s.
- **Movimiento reducido:** sin animación, desplazamiento horizontal con ajuste por tarjeta, sin copias ni botón de pausa.
- **Componentes:** el de servidor arma los datos (tema validado del taller y textos traducidos); el de cliente solo maneja la pausa.
