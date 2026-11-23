## Decisions
- **Regla de disponibilidad:** una opción se puede elegir si existe una variante con `stockLevel` distinto de `OUT_OF_STOCK` que la contiene y coincide con las opciones elegidas en las otras características. Es una función pura y probada sin React.
- **Sin bloqueos:** como la característica propia no cuenta, nunca queda desactivada la opción que permite cambiar dentro de ella. «Limpiar selección» resuelve el caso en que lo elegido en otras características deja sin opciones.
- **Selección desde la URL:** si la URL trae una opción sin existencias, se respeta. La opción se ve desactivada y siguen los avisos actuales: «Agotado» o «combinación no disponible».
- **Accesibilidad:** el radio queda `disabled` y se enlaza con su etiqueta «Agotado» mediante `aria-describedby`.
- **Guía de tallas:** recibe todos los números del producto, que dan el rango, y aparte los agotados en la combinación elegida. Si recomienda un número agotado, lo explica y no ofrece elegirlo, en lugar de ignorar el clic sin avisar.
