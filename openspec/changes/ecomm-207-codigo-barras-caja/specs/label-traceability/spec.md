## ADDED Requirements

### Requirement: Código de barras de la caja
Cada par etiquetado SHALL tener, además de su QR, un código de barras corto `SBC` + 11 cifras al azar + dígito de control, guardado en `label_code` con un índice único. No SHALL derivarse de claves internas. Una reimpresión SHALL conservar el mismo código, y un código emitido sin él SHALL recibirlo al reimprimirse. Un código repetido al emitir no SHALL abortar la transacción.

#### Scenario: Reimpresión de un ingreso
- **WHEN** se reimprime un ingreso
- **THEN** cada caja sale con el mismo QR y el mismo código de barras

#### Scenario: Código mal leído
- **WHEN** se ingresa un código `SBC` con una cifra cambiada
- **THEN** se rechaza por su dígito de control sin consultar la base y se pide leerlo de nuevo

## MODIFIED Requirements

### Requirement: Lectura y representación
El Worker SHALL establecer explícitamente nivel M para QR, fondo blanco y zona silenciosa mínima de cuatro módulos. El código de barras de la caja SHALL representarse en Code 128 con el SKU debajo, sin ensanchar las barras; el detalle de variante SHALL representar su Code128 sin texto inferior. El escalado de QR y barras no SHALL recortar sus módulos al exceder el área.

#### Scenario: Dispositivos de lectura compatibles
- **WHEN** el usuario abre el lector de etiquetas del dashboard
- **THEN** El dashboard SHALL ofrecer cámara con detector nativo cuando admita los formatos pedidos y un decodificador JavaScript gratuito como alternativa, ambos para QR y Code 128. La cámara SHALL utilizar HTTPS o localhost y detenerse al cerrar el lector. Un lector físico SHALL poder ingresar el código por el mismo formulario.

#### Scenario: Lectura con cámara sin detector nativo
- **GIVEN** un dispositivo sin detector nativo en HTTPS o localhost
- **WHEN** el usuario abre el lector y apunta a una etiqueta válida
- **THEN** se decodifica mediante la alternativa gratuita y se detiene la cámara al cerrar el lector
