## MODIFIED Requirements

### Requirement: Pares sin percha
«Perchas y ubicaciones» SHALL listar por orden de ingreso los pares que entraron al almacén y no tienen percha. Cada orden SHALL mostrar su número o nombre, sus productos, sus pares, su fecha y su estado, y SHALL desplegar sus variantes con foto, talla, color, capellada, suela y SKU. El personal SHALL poder buscarlas y generar las etiquetas de una o de varias. Las demás pestañas SHALL avisar cuántos pares hay.

#### Scenario: Stock inicial de un producto nuevo
- **GIVEN** un producto con 8 pares de stock inicial cargados en «Gestionar variantes»
- **WHEN** el almacenista abre «Recepción y perchas»
- **THEN** ve una orden con esos 8 pares sin percha y, al desplegarla, sus variantes

#### Scenario: Todo ubicado
- **WHEN** el almacenista ubica la última caja que faltaba
- **THEN** el aviso desaparece

### Requirement: Unir ingresos
El personal del almacén SHALL poder unificar varias órdenes con pares sin percha en una sola con nombre, sin cambiar su stock ni sus QR. «Ingresos con QR» SHALL mostrarla como una fila con sus variantes dentro. El stock anterior sin QR SHALL poder pasar a una orden, solo por el Administrador, y recibir un QR por par. Repetir la misma solicitud no SHALL emitir más QR.

#### Scenario: Tres ingresos en uno
- **GIVEN** tres órdenes de 3, 2 y 3 pares
- **WHEN** el almacenista las unifica como «Remisión 8»
- **THEN** ve «Remisión 8» con 8 pares y las etiquetas ya impresas siguen sirviendo

#### Scenario: Una sola orden elegida
- **WHEN** el almacenista elige variantes de una única orden
- **THEN** «Unificar órdenes» no se puede pulsar

### Requirement: Pasos después del ingreso
Después de registrar un ingreso, el dashboard SHALL mostrar que sus pares no se venden todavía y los dos pasos que faltan: generar las etiquetas y ubicar las cajas desde su orden. «Ubicar en perchas» SHALL ofrecerse solo en las órdenes etiquetadas y SHALL abrir el lector, donde se elige la percha.

#### Scenario: Ubicar después de imprimir
- **GIVEN** una orden con sus etiquetas generadas
- **WHEN** el almacenista pulsa «Ubicar en perchas» en esa orden
- **THEN** el lector se abre y pide la percha

#### Scenario: Orden sin etiquetas
- **GIVEN** una orden por etiquetar
- **WHEN** el almacenista la revisa
- **THEN** ve «Generar etiquetas» y no «Ubicar en perchas»

## ADDED Requirements

### Requirement: Orden de ingreso
Todas las variantes guardadas juntas en «Gestionar variantes» o en el ingreso del taller SHALL formar una orden de ingreso con número propio. Reintentar un guardado que se cortó SHALL seguir en la misma orden. El número no SHALL cambiar al ubicar o rechazar una parte.

#### Scenario: Dos guardados seguidos
- **WHEN** el almacenista guarda 4 pares de 3 variantes y después 1 par más
- **THEN** ve dos órdenes, una de 4 pares y otra de 1

#### Scenario: Abrir la orden recién creada
- **WHEN** el almacenista pulsa «Ir a Recepción y perchas» después de guardar
- **THEN** la página abre esa orden desplegada y elegida

### Requirement: Estado Etiquetado
Una orden SHALL estar «Por etiquetar» mientras algún par sin percha no tenga su etiqueta generada, con cuántos faltan, y «Etiquetado» cuando todos la tienen.

#### Scenario: Etiquetas generadas
- **GIVEN** una orden «Por etiquetar» con 4 pares
- **WHEN** termina el PDF de sus etiquetas y el almacenista vuelve a la orden
- **THEN** la orden dice «Etiquetado» y ofrece ubicarla y reimprimir

#### Scenario: Orden unificada a medio etiquetar
- **GIVEN** una orden etiquetada de 4 pares y otra por etiquetar de 5
- **WHEN** el almacenista las unifica
- **THEN** la orden nueva dice «Por etiquetar: faltan 5 de 9»

### Requirement: Reimpresión desde los ingresos
«Ingresos con QR» SHALL listar las órdenes de la más reciente a la más antigua, con su enlace para reimprimir, y SHALL poder mostrar las anteriores hasta la primera.

#### Scenario: Etiqueta de una orden antigua
- **GIVEN** un almacén con más de 30 órdenes
- **WHEN** el almacenista pulsa «Mostrar órdenes anteriores»
- **THEN** ve las siguientes y puede reimprimir sus etiquetas
