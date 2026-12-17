## MODIFIED Requirements

### Requirement: Propiedades de la etiqueta
La plantilla SHALL permitir configurar nombre, ancho y alto en unidades relativas, margen de etiqueta y cruces de corte. Cambiar el ancho, el alto o el margen SHALL agregar o quitar celdas de la cuadrícula sin cambiar la medida de las áreas.

#### Scenario: Cambio de tamaño
- **GIVEN** una plantilla abierta con áreas asignadas
- **WHEN** el administrador modifica ancho o alto
- **THEN** el lienzo refleja la nueva proporción con más o menos celdas, las áreas conservan su medida y la vista previa de impresión calcula la medida física resultante

## ADDED Requirements

### Requirement: Celdas de medida fija
Cada celda del lienzo SHALL medir lo mismo al cambiar el tamaño de la etiqueta: 5 × 5 unidades en densidad normal para una plantilla nueva, y la de su cuadrícula anterior para una plantilla guardada antes. La vista previa, el PDF y la validación del servidor SHALL usar la misma cuadrícula. La etiqueta no SHALL achicarse por debajo de lo que ocupan sus áreas.

#### Scenario: Plantilla guardada antes
- **GIVEN** una plantilla guardada con la cuadrícula de 12 × 8 celdas por densidad
- **WHEN** se dibuja, se imprime o se abre en el editor
- **THEN** sus áreas quedan en el mismo lugar y con la misma medida que antes

#### Scenario: Achicar por debajo de las áreas
- **GIVEN** áreas que ocupan 60 × 35 unidades
- **WHEN** el administrador escribe un ancho de 50
- **THEN** la etiqueta conserva su medida y el editor dice que las áreas ocupan hasta 60 × 35 y que hay que moverlas o achicarlas

### Requirement: Tamaños predefinidos de etiqueta
La pestaña «Propiedades» SHALL ofrecer los tamaños S (40 × 25), M (50 × 30), L (70 × 40), XL (100 × 50) y XXL (100 × 70) en unidades, con el tamaño actual marcado. Elegir uno SHALL cambiar el ancho y el alto con las mismas reglas que escribirlos.

#### Scenario: Elegir XL
- **GIVEN** una plantilla nueva de 70 × 40 con celdas de 5 × 5
- **WHEN** el administrador elige XL
- **THEN** la etiqueta mide 100 × 50, la cuadrícula pasa de 14 × 8 a 20 × 10 celdas y XL queda marcado
