## Context

`areaContentBox` repartía la etiqueta (menos su margen) en 12 × 8 celdas por densidad, así que el ancho y el alto estiraban todas las áreas. El editor, el renderizador (vista previa y PDF) y la validación del código de barras del servidor usan esa misma geometría. Las medidas de la plantilla son relativas: la hoja da los milímetros (ECOMM-217).

## Decisions

- `labelGrid(widthMm, heightMm, settings)` arma la cuadrícula: celda en densidad normal (`cellWidthMm`, `cellHeightMm` del diseño) dividida por la densidad, `floor` de las celdas que entran y el sobrante centrado. Todos los consumidores la usan, así el lienzo, la vista previa, el PDF y el servidor coinciden.
- Un diseño sin medida de celda (anterior) usa la celda de su cuadrícula de 12 × 8 a esa medida: el resultado es el mismo que antes (prueba con la fórmula anterior). Al abrirlo, el editor guarda esa celda, así agrandarlo agrega celdas de la misma medida.
- Una plantilla nueva usa celdas de 5 × 5 unidades: L (70 × 40) tiene 14 × 8 celdas.
- Achicar no recorta áreas: `resizedGrid` rechaza la medida y dice cuánto ocupan. Mientras se escribe, la medida se aplica cuando es válida; al salir del campo, una inválida vuelve a la actual con el motivo.
- Tope de 2600 celdas (cada celda es un botón del lienzo; antes el máximo era 48 × 32 = 1536). Una densidad que lo pasaría queda deshabilitada en el selector.
- Cambiar la densidad sigue reasignando las áreas en proporción; si un área del borde queda fuera de la nueva cuadrícula, se rechaza.

## Risks / Trade-offs

- Con unidades relativas, una etiqueta más grande ocupa el mismo lugar en la hoja: su contenido se imprime más chico y el código de barras puede quedar bajo el mínimo legible. El aviso existente lo dice al guardar y «Agrandar al mínimo» lo corrige. El usuario eligió mantener las unidades relativas.
- La cuadrícula centrada mueve las áreas menos de media celda cuando la medida no es múltiplo de la celda.
