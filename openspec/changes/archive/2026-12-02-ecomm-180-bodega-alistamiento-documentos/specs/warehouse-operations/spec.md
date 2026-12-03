## ADDED Requirements

### Requirement: Atributos del par en Alistamiento
La tabla del pedido en Alistamiento y el modal de escaneo SHALL mostrar, por cada producto, su talla, color, capellada y suela por separado, además del nombre, el código y el SKU.

#### Scenario: Buscar el par en la percha
- **WHEN** el almacenista abre un pedido en Alistamiento
- **THEN** cada fila muestra, por ejemplo, «Talla 37 · Color Rosa · Capellada Cuero · Suela Goma»

### Requirement: Documentos obligatorios para despachar
El despacho SHALL exigir la guía de remisión, la guía de envío y la factura electrónica del pedido. El servidor SHALL rechazarlo si falta alguno, y el formulario SHALL indicar cuáles faltan.

#### Scenario: Falta la factura
- **GIVEN** un pedido alistado con las dos guías adjuntas
- **WHEN** el almacenista intenta confirmar el despacho
- **THEN** el formulario indica que falta la factura electrónica y el servidor no registra el despacho
