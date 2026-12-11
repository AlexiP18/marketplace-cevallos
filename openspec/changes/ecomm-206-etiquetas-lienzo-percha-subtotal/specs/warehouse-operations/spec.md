## ADDED Requirements

### Requirement: Percha elegida de una lista con buscador
Donde Bodega pide una percha (ubicar cajas, conteo y devolver un par a percha), el almacenista SHALL poder elegirla leyendo el QR de su etiqueta, escribiendo su código o buscándola en una lista desplegable por código o descripción. Las tres formas SHALL llevar a la misma percha.

#### Scenario: Buscar la percha por su descripción
- **GIVEN** la percha P-205 con la descripción «Pasillo 2»
- **WHEN** el almacenista escribe «pasillo» en la lista de perchas de «Ubicar cajas escaneando» y la elige
- **THEN** la percha P-205 queda elegida y la pantalla pide el nivel y la columna
