## MODIFIED Requirements

### Requirement: Lectura y representación
El Worker SHALL establecer explícitamente nivel M para QR, fondo blanco y zona silenciosa mínima de cuatro módulos. Lienzo, detalle de variante y PDF SHALL representar Code128 sin texto inferior. El escalado de QR y barras no SHALL recortar sus módulos al exceder el área.

#### Scenario: Dispositivos de lectura compatibles
- **WHEN** el usuario abre el lector de etiquetas del dashboard
- **THEN** El dashboard SHALL ofrecer cámara con detector nativo cuando admita los formatos pedidos y un decodificador JavaScript gratuito como alternativa, ambos para QR y Code 128. La cámara SHALL utilizar HTTPS o localhost y detenerse al cerrar el lector. Un lector físico SHALL poder ingresar el código por el mismo formulario.

#### Scenario: Lectura con cámara sin detector nativo
- **GIVEN** un dispositivo sin detector nativo en HTTPS o localhost
- **WHEN** el usuario abre el lector y apunta a una etiqueta válida
- **THEN** se decodifica mediante la alternativa gratuita y se detiene la cámara al cerrar el lector
