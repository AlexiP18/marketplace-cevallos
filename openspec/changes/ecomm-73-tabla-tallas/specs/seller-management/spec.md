## ADDED Requirements

### Requirement: Tabla de tallas del taller
El administrador del almacén del canal activo SHALL poder registrar, para cada número de calzado, el largo del pie que calza con su horma, en centímetros o milímetros. El sistema SHALL guardar la medida en milímetros y SHALL rechazar números inválidos o repetidos, largos fuera de 8 a 35 cm y largos que no crezcan con el número.

#### Scenario: Registro en centímetros
- **GIVEN** el administrador del almacén en su canal
- **WHEN** registra el número 38 con 24,3 cm y el 39 con 25,0 cm, y guarda
- **THEN** la tabla queda guardada como 243 mm y 250 mm, asociada a su almacén

#### Scenario: Largo que no crece con el número
- **GIVEN** una tabla con el 38 en 24,3 cm
- **WHEN** el administrador registra el 39 con 20 cm
- **THEN** la tabla se rechaza indicando que el 39 debe medir más que el 38

#### Scenario: Usuario sin permiso
- **GIVEN** un bodeguero del almacén
- **WHEN** intenta consultar o guardar la tabla de tallas
- **THEN** la operación se rechaza

### Requirement: Tabla de tallas de referencia por defecto
Un almacén sin tabla propia SHALL usar una tabla de referencia general, con medidas promedio del 20 al 45, que puede editar y guardar como propia. SHALL poder volver a la tabla de referencia, lo que borra su tabla propia.

#### Scenario: Almacén nuevo
- **GIVEN** un almacén que nunca guardó su tabla de tallas
- **WHEN** abre «Tabla de tallas»
- **THEN** ve la tabla de referencia con el aviso de que son medidas promedio y puede editarla y guardarla

#### Scenario: Volver a la referencia
- **GIVEN** un almacén con tabla propia
- **WHEN** elige volver a la tabla de referencia
- **THEN** su tabla propia se borra y la tienda vuelve a mostrar la referencia para sus productos
