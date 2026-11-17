## Datos
- **`support_faq`:**
  - restricción CHECK del público;
  - índice por público, estado y posición;
  - las posiciones van de 10 en 10. Una pregunta nueva va al final de su público, y también al cambiar de público.
  - «Subir» y «Bajar» intercambian con la vecina y renumeran el público.
- **`support_contact`:** una sola fila (`CHECK id = 1`).
  - El correo se guarda en minúsculas.
  - El teléfono, como `09X XXX XXXX` o `0X XXX XXXX` (fijos de provincias 02 a 07).
  - El WhatsApp, solo celular.
  - Un horario sin correo, teléfono ni WhatsApp no cuenta como contacto público.
- Como en otros planes del proyecto, las CHECK y los índices se declaran en la migración. El aviso de diferencias de esquema de Vendure los lista igual que los de reseñas.

## Permisos
- **Tienda:** `Public`.
- **Dashboard:** `Authenticated` para leer, dentro del canal del almacén.
- **Superadministrador:** `SuperAdmin` para listar todo y modificar. El servicio lo vuelve a comprobar.
- La ruta `/support` se agrega a las permitidas para el superadministrador (ECOMM-75).

## Tienda
- `getSupportCenter` pide en una sola consulta las preguntas de compradores, las de talleres y los contactos, con `'use cache'`, `cacheLife('minutes')` y la etiqueta `support`. Los cambios del dashboard se ven en unos minutos.
- La página usa el acordeón de la ficha del producto.
  - Cada tema es un `h3` dentro de su sección (`h2`).
  - Los enlaces de contacto se construyen solo con datos válidos (`supportContactLinks`); WhatsApp abre en otra pestaña.
- **Escritorio:** dos columnas, con la tarjeta de soporte fija a la derecha.
- **Celular:** una columna, con la tarjeta de soporte primero.
