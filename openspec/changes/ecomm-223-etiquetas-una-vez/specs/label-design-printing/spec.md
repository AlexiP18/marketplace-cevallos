## ADDED Requirements

### Requirement: Una sola impresión por PDF
La vista previa del PDF de etiquetas SHALL NOT contar como impresión. «Descargar PDF» e «Imprimir» SHALL anotar sus etiquetas como impresas y registrar quién y cuándo antes de entregar el archivo, y después SHALL cerrar la vista previa y dejar la página sin cajas, con un aviso de lo que se imprimió y un enlace a la orden. Un mismo PDF SHALL NOT descargarse ni imprimirse dos veces.

#### Scenario: Descarga de las etiquetas de una orden
- **GIVEN** la vista previa de las 4 etiquetas de una orden
- **WHEN** el almacenista pulsa «Descargar PDF»
- **THEN** recibe el PDF, la vista previa se cierra, la página ya no tiene cajas y la orden pasa a «Etiquetado»

#### Scenario: Dos personas con la misma orden
- **GIVEN** dos vistas previas abiertas de la misma orden
- **WHEN** la segunda persona pulsa «Imprimir» después de que la primera descargó
- **THEN** ve que esas etiquetas ya se imprimieron y no recibe el PDF

#### Scenario: Vista previa cerrada sin imprimir
- **WHEN** el almacenista cierra la vista previa sin descargar ni imprimir
- **THEN** la orden sigue «Por etiquetar»
