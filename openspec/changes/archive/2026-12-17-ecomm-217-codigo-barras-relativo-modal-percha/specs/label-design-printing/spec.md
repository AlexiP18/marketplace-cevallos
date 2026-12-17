## MODIFIED Requirements

### Requirement: Código de barras legible por una pistola 1D
El código de barras de la caja SHALL medirse en la etiqueta impresa y no en las unidades de la plantilla. Impreso, SHALL medir al menos 33 mm a lo largo de las barras, con barras de 5 mm de alto o más y la más fina de 0,2 mm o más. SHALL llenar su área sin deformarse, acortando las barras si el área es angosta, y la escala del contenido no SHALL dejarlo por debajo del mínimo. El editor SHALL mostrar qué parte de la etiqueta ocupa y el mínimo en la hoja sugerida, y no SHALL guardar una plantilla más chica. El servidor SHALL rechazarla al guardar.

#### Scenario: Área chica
- **GIVEN** un código de barras que ocupa el 25 % del ancho de la etiqueta y necesita el 32 %
- **WHEN** el almacenista pulsa «Guardar plantilla»
- **THEN** ve «Muy chico para una pistola 1D» con lo que ocupa y el mínimo, y la plantilla no se guarda
- **AND** «Agrandar al mínimo» lleva el área al tamaño necesario

#### Scenario: Área girada
- **GIVEN** el código de barras girado 90° en una franja de dos columnas de 24 que ocupa todo el alto
- **WHEN** se guarda la plantilla de 70 × 40 unidades
- **THEN** se guarda, porque impresa da un código de más de 33 mm a lo largo de las barras

#### Scenario: Colocar el código en pocas celdas
- **GIVEN** dos celdas elegidas y espacio libre alrededor
- **WHEN** el almacenista pulsa «Código de barras»
- **THEN** el área crece hasta el mínimo legible, sin pisar otra, y un aviso lo dice

#### Scenario: Otras unidades
- **WHEN** se duplican el ancho, el alto y los espacios de una plantilla
- **THEN** el mínimo en porcentaje y el resultado son los mismos

## ADDED Requirements

### Requirement: Hoja limitada por el código de barras
La vista previa SHALL limitar las columnas y las filas a las que dejan legible el código de barras con el papel y los márgenes elegidos, y SHALL mostrar ese tope, la medida del código y la medida mínima de la etiqueta. Un valor mayor SHALL bajar al tope con un aviso, también al cambiar el papel o un margen. Si no entra ni una etiqueta legible, «Aplicar cambios» no SHALL poder pulsarse. El servidor SHALL rechazar un PDF cuya hoja deje ilegible el código.

#### Scenario: Demasiadas filas
- **GIVEN** una plantilla que admite hasta 8 filas en A4
- **WHEN** el almacenista escribe 15 filas
- **THEN** quedan 8 filas y un aviso dice por qué

#### Scenario: Margen que reduce la hoja
- **GIVEN** la hoja con 8 filas
- **WHEN** el almacenista pone 80 mm de margen superior
- **THEN** las filas bajan a las que siguen legibles

#### Scenario: Plantilla anterior con el código chico
- **GIVEN** una plantilla guardada cuyo código queda chico con 10 etiquetas por hoja
- **WHEN** el almacenista abre la vista previa
- **THEN** la hoja se abre con menos etiquetas, del tamaño que el código necesita

#### Scenario: Hoja ilegible enviada al servidor
- **WHEN** se pide un PDF de 4 columnas para una plantilla que admite 2
- **THEN** el servidor lo rechaza e indica el máximo de columnas y filas
