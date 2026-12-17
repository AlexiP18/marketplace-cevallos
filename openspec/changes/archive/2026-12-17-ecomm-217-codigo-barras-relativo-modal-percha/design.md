## Context

ECOMM-208 fijó el mínimo de 33 × 8 mm para una pistola 1D. ECOMM-214 y ECOMM-216 separaron leer de guardar en la percha.

## Goals / Non-Goals

- Meta: que el código impreso se lea siempre, y que el almacenista no tenga que calcular milímetros.
- Meta: ver qué hay en un cuadro de la percha mientras se leen cajas.
- Fuera de alcance: el QR y las imágenes, que siguen la proporción de la celda; el modal «Ubicar cajas escaneando».

## Decisions

- **La hoja da los milímetros.** La etiqueta se estira a su celda, así que el ancho y el alto de la celda definen el tamaño del código. El mínimo de la etiqueta se separa en dos: uno de ancho, que limita las columnas, y uno de alto, que limita las filas.
- **El lienzo usa la hoja sugerida como referencia.** Guardar necesita una regla que no dependa de una hoja elegida después. La hoja sugerida depende solo de la proporción de la etiqueta, así que cambiar las unidades no cambia el resultado.
- **Imprimir no exige el mínimo del lienzo.** Una plantilla anterior con el código chico se imprime con menos etiquetas por hoja. Solo se rechaza si no entra ni una.
- **Alto variable de las barras.** El grosor de las barras es lo que limita la lectura; su alto puede bajar. Se usa 5 mm, o el 15 % del largo del símbolo si es mayor, que es el mínimo habitual de Code128 para lectura a mano. El alto mínimo del área baja de 8 a 6,5 mm con el SKU incluido.
- **El valor que se pasa baja al tope.** Bajarlo con un aviso deja siempre una hoja imprimible. Un error obligaría a probar números.
- **El cuadro elegido no se suelta al pulsarlo.** Durante la lectura se pulsa para ver su contenido. Volver a pulsarlo también devuelve el foco al campo de la pistola.

## Risks / Trade-offs

- El mínimo supone una impresión nítida y a tamaño real. Una impresora que escale la hoja («Ajustar a la página») puede dejar el código por debajo.
- Las pruebas decodifican el PDF con un lector por software; falta probar con una pistola física.
