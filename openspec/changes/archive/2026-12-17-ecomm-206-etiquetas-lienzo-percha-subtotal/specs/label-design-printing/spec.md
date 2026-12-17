## ADDED Requirements

### Requirement: Mover áreas en el lienzo
El editor de plantillas SHALL permitir arrastrar con el mouse una variable del lienzo a otro lugar de la cuadrícula. El área SHALL quedar dentro de la etiqueta y no SHALL pisar otra área; si el lugar está ocupado, el editor SHALL decir qué variable lo ocupa y dejar el área en su última posición válida. El editor SHALL ofrecer también mover el área elegida una celda con Alt + flechas y con botones.

#### Scenario: Arrastrar el QR a un lugar libre
- **GIVEN** una plantilla con el QR de alistamiento a la izquierda y la talla a la derecha
- **WHEN** el almacenista arrastra el QR tres celdas a la derecha, a un espacio libre
- **THEN** el QR queda en esa posición con su mismo tamaño

#### Scenario: Arrastrar sobre otra variable
- **WHEN** el almacenista arrastra el QR sobre las celdas de la talla
- **THEN** el QR no pisa la talla y el editor dice que ese espacio lo usa «Talla»

### Requirement: Tamaño de texto según el área
El campo «Tamaño de texto» SHALL limitarse al tamaño máximo con el que el texto entra en su área. Si un área guardada tiene un tamaño mayor, el editor SHALL avisarlo y ofrecer ajustarlo al máximo.

#### Scenario: Tamaño mayor que el área
- **GIVEN** un área de texto cuyo máximo es 6,5 unidades
- **WHEN** el almacenista escribe 12 en «Tamaño de texto»
- **THEN** el tamaño queda en 6,5 unidades

### Requirement: Orientación automática en áreas altas
Al colocar el código de barras o una variable de texto en un área más alta que ancha, el editor SHALL girarla 90°. Los QR, las fotos, los logos y las imágenes no SHALL girarse. El almacenista SHALL poder cambiar la orientación después.

#### Scenario: Código de barras en una columna
- **WHEN** el almacenista coloca el código de barras en un área de 2 columnas por 6 filas
- **THEN** el código de barras queda girado 90° y ocupa el alto del área

### Requirement: Aviso flotante de códigos obligatorios
Si falta el QR de alistamiento o el código de barras al pulsar «Guardar plantilla», el editor SHALL mostrar un mensaje flotante en la esquina superior derecha que diga qué falta, con una acción para ir a las variables de códigos. No SHALL mostrar el aviso como un bloque sobre el lienzo.

#### Scenario: Guardar sin código de barras
- **GIVEN** una plantilla con el QR de alistamiento y sin el código de barras
- **WHEN** el almacenista pulsa «Guardar plantilla»
- **THEN** un mensaje flotante arriba a la derecha dice que falta el código de barras, ofrece «Ir a Códigos» y la plantilla no se guarda

## MODIFIED Requirements

### Requirement: Aplicar los cambios de la hoja
En la vista previa de etiquetas, los cambios de la hoja (tamaño, filas, columnas y márgenes) SHALL aplicarse con «Aplicar cambios». Mientras tanto, la vista previa no SHALL regenerarse. «Aplicar cambios» SHALL estar en un pie fijo de la columna de la hoja, visible aunque esa columna se desplace. «Descargar PDF» e «Imprimir» SHALL estar en el encabezado del modal.

#### Scenario: Cambiar márgenes
- **WHEN** el almacenista cambia dos márgenes y pulsa «Aplicar cambios»
- **THEN** el PDF se genera una sola vez, con los dos márgenes

#### Scenario: Acciones a la vista
- **GIVEN** la vista previa abierta en una pantalla baja, con la columna de la hoja desplazada hasta arriba
- **THEN** «Aplicar cambios» se ve al pie de la columna y «Descargar PDF» e «Imprimir» en el encabezado
