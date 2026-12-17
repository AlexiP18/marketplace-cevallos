## ADDED Requirements

### Requirement: Reemplazo de un QR dañado
El bodeguero o administrador SHALL emitir un QR nuevo para un par en recepción, en percha o aislado cuya etiqueta se dañó, con un motivo. El QR anterior SHALL quedar anulado y enlazado al nuevo, y su lectura SHALL indicar que fue reemplazado. La reimpresión de un ingreso SHALL usar el QR vigente de cada par. El reemplazo SHALL NOT mover stock, y repetir la misma solicitud SHALL devolver el mismo QR.

#### Scenario: Etiqueta rota que se lee
- **GIVEN** un par en `P-A01` con la etiqueta rasgada
- **WHEN** el bodeguero lo escanea y emite un QR nuevo
- **THEN** el par conserva su estado, ubicación e historial, y el QR anterior se rechaza al leerlo

#### Scenario: QR ilegible por descarte
- **GIVEN** tres pares de una variante registrados en `P-A01` y una caja con el QR ilegible
- **WHEN** el bodeguero lee los dos QR legibles e indica una caja ilegible
- **THEN** el par que quedó sin leer recibe un QR nuevo

#### Scenario: Descarte que no cuadra
- **GIVEN** tres pares registrados y una caja ilegible
- **WHEN** el bodeguero lee solo un QR legible
- **THEN** el sistema rechaza el reemplazo e indica que faltan lecturas o que se cuente la percha

### Requirement: Lectura con teclado latinoamericano
El sistema SHALL aceptar un QR de par o de percha leído por un lector USB que escribe `Ñ` en lugar de `:` y apóstrofos en lugar de guiones, y SHALL tratarlo como el código correcto en todas las lecturas.

#### Scenario: Lector configurado en inglés
- **WHEN** un lector escribe `SBX1Ñ1a2b3c4d'…` en una computadora con teclado latinoamericano
- **THEN** el sistema encuentra el par de `SBX1:1a2b3c4d-…`
