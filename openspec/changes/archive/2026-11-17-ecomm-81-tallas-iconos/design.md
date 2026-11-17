## Varias tallas
- La proyección `footwear_catalog_attribute` se consulta con contención JSONB e índice GIN `jsonb_path_ops`, que solo admite `@>`.
- Para elegir varias tallas, `footwearContainments` arma una contención por talla, con los demás atributos repetidos en cada una, y las une con `OR`:
  - todos los atributos siguen coincidiendo en una misma variante;
  - cada rama puede usar el índice (BitmapOr).
- Se limita a 30 tallas para acotar la consulta. El valor de `talla` de enlaces anteriores se suma a la lista.
- En la tienda, `buildSearchInput` lee el parámetro repetido, quita vacíos y repetidos y envía `tallas`.
  - El bloque lo arma con `getAll`/`append`.
  - Las tallas elegidas que ya no están disponibles siguen visibles para poder quitarlas.

## Bloques de talla
- Cinco columnas en el panel (unos 250 px), con botones `aria-pressed` agrupados por el título.
- Elegido: fondo del color principal y texto con su contraste.
- Los botones de color conservan el fondo tenue con marca de verificación, para no ocultar el círculo.

## Íconos
- Todos los íconos son decorativos (`aria-hidden`): el nombre accesible sigue siendo el texto.
- Las categorías se reconocen por su slug (`calzado-hombre`, `calzado-mujer`, `calzado-ninos`, `calzado-infantil`). Una categoría nueva usa la huella, sin romper la barra.
- «Catálogo» y «Todo el calzado» (menú del celular) usan el mismo ícono.
