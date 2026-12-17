## Why
Revisión del 2026-12-08 (ECOMM-199):
- Los interruptores de «Modalidades de cobro» no cargaban lo guardado ni respondían: el `Switch` del dashboard convierte un `checked` ausente en `false`.
- En el editor de etiquetas: el lienzo se encogía al elegir un área; los textos largos salían cortados; el lienzo quedaba sin datos si el primer producto no tenía variantes; una variable podía borrar a otra sin aviso; no había deshacer ni atajos.
- «Gestionar variantes» mostraba todas las combinaciones sin preguntar cuáles fabrica el almacén.

## What Changes
- Cobros: interruptores controlados desde lo guardado.
- Editor de etiquetas: cierre solo con X o «Cerrar», interruptor para cruces de corte, variables una al lado de otra, editar y eliminar como íconos junto al zoom, deshacer y rehacer, zoom con la rueda, Supr y Retroceso, sin avisos por cada área, sin solapes, datos de ejemplo y del almacén siempre visibles, y texto ajustado también por ancho (afecta además al PDF).
- Variantes: paso previo para elegir todas las combinaciones o algunas, y creación de las que faltan sin stock.

## Capabilities
### Modified Capabilities
- `label-design-printing`: editor de plantillas y ajuste del texto.
- `seller-management`: modalidades de cobro con interruptores que reflejan lo guardado.
- `footwear-variants-inventory`: elección de combinaciones antes de la tabla.
