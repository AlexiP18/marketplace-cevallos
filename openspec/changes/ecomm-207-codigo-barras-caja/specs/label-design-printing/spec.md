## MODIFIED Requirements

### Requirement: Presentación de color y barras
El color variable SHALL mostrarse mediante una muestra coloreada y su nombre. La imagen del código de barras SHALL verse en el lienzo y en el PDF con el código de barras de cada caja y su SKU debajo como texto; en el lienzo SHALL usarse un ejemplo del mismo tamaño.

#### Scenario: Etiqueta con color y código de barras
- **GIVEN** una plantilla con ambos contenidos
- **WHEN** se renderiza para una variante
- **THEN** se ve la muestra de color con su nombre y el código de barras con el SKU debajo, también en el lienzo del editor

#### Scenario: Código de barras distinto por caja
- **GIVEN** un PDF con dos pares de la misma variante
- **WHEN** se lee el código de barras de cada etiqueta
- **THEN** cada uno da el código de su caja, también en un área girada 90°
