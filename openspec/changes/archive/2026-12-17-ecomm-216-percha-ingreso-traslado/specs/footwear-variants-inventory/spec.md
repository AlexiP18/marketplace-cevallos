## MODIFIED Requirements

### Requirement: Matriz de existencias por variante
La gestión de variantes SHALL mostrar filas por combinación de color y materiales y columnas por talla, con una celda de stock total por variante. Las variantes nuevas SHALL iniciarse con stock cero. El ingreso desde la matriz SHALL entrar siempre a recepción, sin pedir una percha, SHALL emitir un QR por par y, al terminar, SHALL ofrecer imprimir las etiquetas de todos sus ingresos en un PDF.

#### Scenario: Consulta y gestión de stock existente
- **GIVEN** una variante guardada visible en la matriz
- **WHEN** el administrador consulta su celda de stock
- **THEN** ve el total y puede abrir la gestión de stock por percha para registrar un movimiento

#### Scenario: Variante nueva
- **GIVEN** una configuración de color, talla y materiales pendiente
- **WHEN** el administrador guarda las variantes
- **THEN** se crean con stock cero hasta confirmar una recepción física

#### Scenario: Stock inicial con etiquetas
- **WHEN** el administrador escribe 6 pares en dos celdas, elige «A recepción» y guarda
- **THEN** los pares quedan en recepción con su QR y un aviso enlaza a Etiquetas con los dos ingresos

#### Scenario: Crear sin ingresar pares
- **WHEN** el administrador elige «Solo crear variantes» y guarda
- **THEN** las variantes se crean sin ingresar pares y ninguna opción menciona una percha
