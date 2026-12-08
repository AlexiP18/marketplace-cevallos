## MODIFIED Requirements

### Requirement: Preparación local antes de guardar
La gestión de variantes SHALL mostrar a ancho completo todas las combinaciones de color, capellada y suela de la ficha en filas, y sus tallas en columnas. En cada celda el administrador SHALL escribir cuántos pares ingresan, con subtotales por fila y por talla y un total. Debajo SHALL haber un resumen: pares a ingresar, variantes creadas, combinaciones posibles, pares en percha y el detalle por color. Al guardar SHALL crearse las variantes que faltan, con el precio de las reglas de la ficha.

#### Scenario: Alta de varias variantes
- **GIVEN** la percha P-01 elegida y 3 pares en Negro, Cuero, Caucho talla 38 y 2 en la talla 39
- **WHEN** el administrador pulsa «Guardar ingreso (5 pares)»
- **THEN** se crean las dos variantes y entran 3 y 2 pares a P-01

#### Scenario: Valor inválido
- **WHEN** una celda tiene «2.5»
- **THEN** no se guarda nada y el aviso indica la cantidad de celdas inválidas

### Requirement: Matriz de existencias por variante
Cada celda de una variante existente SHALL mostrar su stock en percha y los pares sin ubicar. Las cantidades SHALL ingresar a la percha elegida como recepción de Bodega, con asiento de kardex; «Solo crear variantes» SHALL crearlas con stock cero.

#### Scenario: Consulta y gestión de stock existente
- **GIVEN** una variante con 4 pares en percha
- **WHEN** el administrador escribe 6 en su celda y guarda con la percha P-01
- **THEN** la celda muestra 10 y el kardex registra la recepción

#### Scenario: Variante nueva
- **GIVEN** «Solo crear variantes» elegido
- **WHEN** el administrador escribe 1 en una celda nueva y guarda
- **THEN** la variante se crea con stock cero
