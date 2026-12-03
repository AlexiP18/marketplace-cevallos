## Implementation
- [x] 1.1 Reglas compartidas `product-rules.ts`: datos obligatorios, 4 fotos y combinaciones repetidas.
- [x] 1.2 Suscriptor bloqueante en el servidor y validación de combinaciones repetidas en el campo.
- [x] 1.3 Visibilidad y eliminación de valores comunes: migración, entidad, servicio, API y diálogo «Administrar».
- [x] 1.4 Bloque de fotos, bloque de peso (kg o lb), aviso de datos obligatorios, contadores y total de extras.
- [x] 1.5 Bloque de facetas fuera y acceso a «Gestionar variantes».
- [x] 1.6 Pruebas.

## Evidencia
- Servidor: 519 pruebas sin fallos (incluye `test/product-form-ecomm187.test.cjs`). `tsc`, `check-types:dashboard` y `npm run build` sin errores.
- Navegador (copia aislada de la base de desarrollo, almacén «taller-desarrollo»):
  - Crear con solo el nombre: el guardado se detiene, el aviso lista los 11 datos que faltan, cada campo queda marcado y el foco va a «Código».
  - «Color 2» Azabache rgb(0,0,0) junto a «Color 1» Negro #000: marca «Repetido» y no guarda.
  - Peso en kg: 0,90 kg muestra «Equivale a 1,98 lb». Se guardó 0,9 kg.
  - Producto 95 creado con foto principal, clasificación, precios y peso; se abrió «Gestionar variantes».
  - En la ficha 95 sin variantes, el bloque lleva a «Gestionar variantes». No aparece «Valores de faceta».
  - Columna derecha: Habilitado, Peso por par con caja, Clasificación, Fotos. La tarjeta de campos personalizados vacía no se muestra.
  - «Administrar» suelas: TR oculta (sale de la lista de la ficha); eliminar EVA y la capellada Cuero se rechaza porque las usan 1 y 2 productos; Caucho se elimina y se restaura.
- Admin API en la copia: crear un producto incompleto se rechaza con la lista de lo que falta; deshabilitar el producto 86 (anterior, sin peso) funciona; guardar su ficha pide el peso; dos combinaciones con el mismo nombre se rechazan.
- Corregido durante la verificación: el contador tenía `required` nativo y el navegador detenía el envío antes del aviso; la casilla «Mostrar» dentro de un `<label>` se pulsaba dos veces; la consulta de uso buscaba el nombre de la opción en `product_option` en lugar de su traducción.
- Pendiente:
  - El límite de 4 fotos en el navegador: la copia tenía solo 2 imágenes. El rechazo del servidor con más de 4 está cubierto por pruebas unitarias.
  - La migración `1791780200000` se aplicó en la copia. En la base de desarrollo se aplicará al reiniciar el servidor de desarrollo.
