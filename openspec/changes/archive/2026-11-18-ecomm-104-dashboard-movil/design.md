## Orden de columnas
Vendure 3.7 permite registrar `viewOptionDefaults` por `pageId`. La precedencia es: preferencias guardadas del usuario (en localStorage y en el SettingsStore del servidor), luego extensiones y luego el código.

Por eso el orden nuevo se aplica a usuarios sin preferencias guardadas, como los talleres recién aprobados. Quien ya personalizó una lista conserva su orden. Vendure fija `id`, `createdAt` y `updatedAt` al inicio: en Pedidos se oculta `updatedAt` y se muestra `orderPlacedAt`, más útil para despachar.

## Estilos
`responsive.css` va en multivendor junto a `navigation-scope.css`, porque afecta al diseño general.

- **Letra de 16 px:** es el umbral bajo el que Safari en iPhone amplía la pantalla al enfocar un campo.
- **Selectores nativos:** el dashboard aplica `appearance: base-select`, que dibuja su propia flecha; con `display: block` la flecha cae a otra línea. Se aplica `display: flex` a `main select` en todos los tamaños, el mismo arreglo que ya usaba reviews-page.

## Kardex
En el celular se muestra una lista de tarjetas: tipo, pares (en rojo si son salidas), modelo/SKU, ubicación, saldos, fecha y usuario. Desde `md` se muestra la tabla existente.

La cantidad se muestra tal como la registra Vendure, sin «+». Las reservas y liberaciones son positivas y no cambian el stock físico.

## Etiquetas
El diseñador necesita arrastrar sobre celdas de unos 23 px. En lugar de rediseñarlo para el tacto, se avisa en el celular. Diseñar una etiqueta es una tarea ocasional de escritorio, mientras que imprimir es frecuente y sí funciona en el celular.
