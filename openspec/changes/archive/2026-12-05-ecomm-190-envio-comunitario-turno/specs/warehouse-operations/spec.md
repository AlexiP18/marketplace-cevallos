## MODIFIED Requirements

### Requirement: Documentos obligatorios para despachar
El despacho de un pedido de taller SHALL exigir la guía de remisión, la guía de envío y la factura electrónica del pedido. El servidor SHALL rechazarlo si falta alguno, y el formulario SHALL indicar cuáles faltan. En un envío comunitario, el taller SHALL adjuntar solo su factura electrónica para entregar al almacén de turno, y el almacén de turno SHALL adjuntar las dos guías y su factura para despachar el envío.

#### Scenario: Falta la factura
- **GIVEN** un pedido alistado con las dos guías adjuntas
- **WHEN** el almacenista intenta confirmar el despacho
- **THEN** el formulario indica que falta la factura electrónica y el servidor no registra el despacho

#### Scenario: Envío comunitario sin la guía de envío del turno
- **GIVEN** un envío comunitario con todos los talleres entregados y sin la guía de envío del almacén de turno
- **WHEN** el almacén de turno intenta confirmar el despacho
- **THEN** el sistema indica que falta la guía de envío y no despacha
