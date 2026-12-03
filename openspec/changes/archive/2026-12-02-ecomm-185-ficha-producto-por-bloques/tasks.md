## Implementation
- [x] 1.1 Bloques Clasificación, Combinaciones de color y Precios.
- [x] 1.2 Pestañas por color.
- [x] 1.3 Nombre, Slug y Código alineados; celdas ocultas sin hueco.
- [x] 1.4 Habilitado por defecto en productos nuevos.
- [x] 1.5 Modales dentro de la pantalla.
- [x] 1.6 Extras sin desborde y columnas ordenables.
- [x] 1.7 Variantes actualizadas al guardar.
- [x] 1.8 Pruebas.

## Evidencia
- Servidor: 512 pruebas sin fallos (incluye `test/product-form-ecomm185.test.cjs`). `npm run check-types:dashboard` y `npm run build` sin errores.
- Navegador (copia aislada, almacén «taller-desarrollo», 1366×900):
  - Producto nuevo: los tres bloques en su lugar y «Habilitado» activo; al crearlo, la base guarda `enabled = true`.
  - Producto 87: Nombre, Slug y Código a 203 px; el bloque de campos personalizados ya no deja el hueco de 14 filas vacías.
  - Columna «Sintético»: primer clic ordena 28,80 → 42,00 (`aria-sort="ascending"`), segundo clic al revés.
  - Producto nuevo con un color: tras agregar «Color 2» (Rojo) y pulsar «Actualizar», la combinación aparece en «Variantes de producto» sin recargar.
  - Modal «Insertar imagen» en una pantalla de 560 px: ocupa de 16 a 544 px, con la X visible y desplazamiento interno.
- Pendiente: no se revisó en un teléfono.
