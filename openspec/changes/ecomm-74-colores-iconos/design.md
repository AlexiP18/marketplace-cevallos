## Datos
- El detalle del producto usa el esquema tipado de la demo de Vendure, que no incluye los campos propios de `ProductOption`. Por eso `getProductOptionColors` pide los colores en otra consulta (`parse`), con caché de horas y etiquetas `products` y `product-options-<slug>`. Si falla, las opciones se muestran con el color deducido del nombre.
- Los grupos se reconocen por el prefijo del código con que se crean (`calzado-talla`, `calzado-color`, `calzado-capellada`, `calzado-suela`).

## Colores
- `swatchColors` prioriza los códigos registrados (`#rgb` o `#rrggbb`, hasta 3) y descarta valores no hexadecimales. Si no hay, separa el nombre por «/», «,», «y», «+», «&» o « - » y busca cada parte en `COLOR_NAMES`: primero la frase completa («azul marino») y luego su primera palabra conocida. Sin tildes ni mayúsculas.
- `swatchBackground` arma el CSS solo con colores validados: uno sólido, dos con `linear-gradient` en diagonal y tres con `conic-gradient`. El círculo tiene borde para que el blanco se vea sobre fondos claros y el negro sobre oscuros.
- El círculo es decorativo (`aria-hidden`): el nombre del color sigue siendo el texto de la opción.
