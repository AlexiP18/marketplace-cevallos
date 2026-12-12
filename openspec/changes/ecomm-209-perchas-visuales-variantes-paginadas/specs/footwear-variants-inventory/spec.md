## ADDED Requirements

### Requirement: Resumen de variantes en la ficha del producto
El bloque «Variantes de producto» de la ficha SHALL mostrar cuántas variantes y combinaciones hay, los colores, capelladas, suelas y tallas elegidos, y cada combinación con pares con su precio y las existencias por talla, separando las que no están ubicadas en una percha. Cada talla SHALL abrir su variante. Las combinaciones sin pares SHALL quedar plegadas. «Gestionar variantes» SHALL seguir en el bloque.

#### Scenario: Producto con pocas combinaciones con pares
- **GIVEN** un producto con 675 variantes en 27 combinaciones y pares en 3 de ellas
- **WHEN** el almacenista abre la ficha
- **THEN** ve las 3 combinaciones con sus tallas y existencias
- **AND** «24 combinaciones sin pares» se puede desplegar

### Requirement: Paginación de Gestionar variantes
La tabla de «Gestionar variantes» SHALL mostrar las filas por página que se elijan (10, 25, 50, 100 o todas) y controles para avanzar y retroceder; la elección SHALL recordarse en ese navegador. Los subtotales, el ingreso y la creación de variantes SHALL contar las filas de todas las páginas, y la selección en bloque solo las de la página. Una cantidad inválida SHALL llevar a la página donde está al intentar guardar.

#### Scenario: Cambio de página con cantidades escritas
- **GIVEN** una tabla de 27 filas en páginas de 10 con cantidades escritas en la primera
- **WHEN** el almacenista pasa a la segunda página
- **THEN** ve las filas 11 a 20 y el subtotal conserva las cantidades de la primera
