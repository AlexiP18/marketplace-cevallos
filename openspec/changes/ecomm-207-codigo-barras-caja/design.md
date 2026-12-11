## Context

El QR de la caja (`SBX1:<uuid>`) es su identidad: ubicación, alistamiento, conteo, Control de pares y reetiquetado lo resuelven en `LabelCodeService`. El código de barras de la etiqueta llevaba el SKU y el PDF lo dibujaba una vez por variante (ECOMM-142).

## Goals / Non-Goals

**Goals:**
- Una pistola 1D hace todo lo que hace una 2D con la caja y con la percha.
- El código de barras no permite deducir el de otra caja.
- Lo escribe bien un lector configurado en inglés con el teclado latinoamericano (ECOMM-202).

**Non-Goals:**
- Llevar el inventario por SKU, sin identidad por caja.
- Leer el código de barras de fábrica de la caja.

## Decisions

- **Código al azar, no el id.** El primer intento derivaba el código del id de `label_code`. Era correlativo: con un código visto se podía teclear el de otra caja sin tenerla, y RNF-06 pide que los identificadores públicos no expongan claves internas. Se usan 11 cifras de `randomInt`, guardadas en `label_code.barcode` con índice único.
- **Solo letras y cifras, con dígito de control.** `SBC` + 11 cifras + Luhn. Sin `:` ni `-`, que un lector en inglés escribe mal con el teclado latinoamericano. El dígito de control detecta una cifra mal leída o dos invertidas antes de consultar la base.
- **Choques sin abortar la transacción.** Las inserciones usan `ON CONFLICT DO NOTHING` y repiten con otro código solo los pares que faltan, hasta 5 veces. Un `INSERT` que falla dentro de una transacción de Postgres la deja abortada, y no se podría reintentar.
- **Cajas anteriores.** La columna es opcional. Al reimprimir un lote, cada código sin código de barras recibe uno con un `UPDATE ... WHERE "barcode" IS NULL AND NOT EXISTS`.
- **El PDF pone el código de cada caja encima.** Todos los códigos de caja tienen el mismo largo, así que su imagen mide lo mismo. La etiqueta base se dibuja una vez por variante con un ejemplo del mismo tamaño, que solo sirve para calcular el lugar y el giro. Cada par pone encima su código de barras, igual que su QR.
- **SKU debajo de las barras.** `alttext` de bwip-js, con un tamaño que se achica con el largo del SKU para no ensanchar la imagen. El ancho de las barras queda en 462 px a escala 3, contra 1386 px del código con un SKU de 37 caracteres.
- **Percha por id.** La percha ya se puede teclear por su código visible, así que `SBP` + id no expone nada nuevo.
- **Una caja leída dos veces cuenta una.** El servidor ya resuelve cada lectura a su `label_code`. En el reetiquetado, el dashboard deduplica con `pairCode`, que `scanLookup` ahora devuelve.

## Risks / Trade-offs

- Las etiquetas impresas antes de ECOMM-207 siguen con el SKU en el código de barras; una pistola 1D no puede ubicarlas hasta reimprimirlas. El mensaje lo dice.
- Con un millón de cajas, la probabilidad de que un código nuevo repita uno existente es de 1 en 100 000 por caja. Se resuelve con el reintento descrito.
- Un sistema de caja de otro comercio ya no lee el SKU en el código de barras de la etiqueta; el SKU sigue impreso como texto.
