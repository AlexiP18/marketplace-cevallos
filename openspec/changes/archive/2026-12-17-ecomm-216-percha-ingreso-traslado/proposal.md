## Why

Tres pasos de «Recepción y perchas» obligaban a trabajar a ciegas o a escribir datos que no correspondían:

- Al leer cajas con un cuadro de la percha elegido, el cuadro no cambiaba hasta guardar. El almacenista no veía cuántas cajas llevaba en cada lugar. Si el foco estaba en un cuadro, la lectura de la pistola se perdía.
- El ingreso del taller pedía una percha, aunque todo ingreso entra a recepción y la percha se decide al ubicar cada caja. Además se registraba una variante a la vez.
- El traslado se hacía con listas: sin ver la percha, sin nivel ni columna, sin saber cuántas cajas se podían mover y con el motivo escrito a mano.

## What Changes

- Cada caja leída suma en el cuadro de su destino y resta en el de su origen, con una marca «+N» o «−N» mientras falte guardar. La pistola funciona con el foco en cualquier parte del modal, salvo otro campo de texto.
- **BREAKING** (Admin API): se quita `destinationShelfId` de `receiveWarehouseStock` y los campos de percha de destino de los ingresos. Una migración elimina la columna.
- «Ingreso del taller» usa la tabla de «Gestionar variantes», con sus filtros y columnas fijas, y solo las combinaciones que el producto ya tiene.
- «Trasladar entre perchas» elige origen y destino en el dibujo de la percha, muestra los productos del lugar con su tope y toma el motivo de una lista con «Otro motivo».
- La tabla de ingreso muestra los tonos guardados en cada variante.

## Impact

- Capacidades: `warehouse-operations`, `footwear-variants-inventory`.
- Código: `plugins/warehouse`, `plugins/footwear-catalog` (matriz y consulta `footwearVariantGrid`) y `plugins/shared` (tabla común).
- Datos: la migración `1791781400000` elimina `warehouse_receipt.destinationShelfId`. El destino elegido en ingresos anteriores se pierde; los pares y su ubicación no cambian.
