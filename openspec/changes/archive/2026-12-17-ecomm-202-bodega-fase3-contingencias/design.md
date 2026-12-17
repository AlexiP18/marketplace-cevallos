## Reemplazo de QR
- El QR nuevo se emite listo para escanear en un lote propio. «Imprimir la etiqueta nueva» abre Etiquetas con ese lote.
- El QR anterior queda anulado y enlazado al nuevo. `find` y `resolve` lo rechazan con un aviso claro.
- `issueMany` sigue la cadena de reemplazos: la reimpresión de un ingreso sale con el QR vigente de cada par y no con el anulado.
- El par cambia de `labelCodeId`. El historial se consulta por par, así que conserva los eventos de sus QR anteriores. Las lecturas del QR anterior en un conteo abierto pasan al nuevo.
- Solo se reemplaza en estados sin un pedido que dependa del QR: en recepción, en percha, en cuarentena, dañado o impar. Un par alistado se retira antes del pedido.
- Una clave de solicitud guarda la operación en los eventos. Repetirla devuelve el mismo resultado sin emitir otro QR.

## Descarte de QR ilegibles
1. Se elige la percha y la variante, con el código de barras de la caja, un QR legible o el SKU.
2. Se leen los QR legibles. Cada uno debe ser de la variante y estar en percha en esa percha.
3. Los pares en percha de la variante que quedan sin leer deben ser tantos como las cajas ilegibles:
   - si sobran pares, faltan lecturas o hay pares que no están (se sugiere contar la percha);
   - si sobran cajas, pueden ser stock sin QR (se sugiere serializarlo).
4. Los pares sin leer se bloquean con `FOR UPDATE` antes de reemplazarlos.

## Ajuste y kardex
- `reasonCode` es obligatorio en el ajuste y un CHECK lo restringe. «Otro» exige una nota de 15 caracteres.
- Las notas del kardex se crean vacías al publicarse el movimiento y `record()` las completa en la misma operación.
- El trigger admite solo ese primer llenado (nota vacía y sin código). Cualquier otro cambio o borrado falla.

## Lector USB
- `CodeScanner` muestra un campo junto a la cámara. El Enter del lector usa el código sin enviar el formulario de la pantalla. No es un `<form>`, así que puede ir dentro de otro.
- Las pantallas que ya tienen su campo de lectura lo ocultan con `manual={false}`.
- `normalizeScannedCode` corrige `Ñ` por `:` y `'` por `-` solo en los prefijos `SBX1` y `SBS1`. Lo usan `LabelCodeService`, `parseShelfScan`, `scanLookup` y el campo USB.
