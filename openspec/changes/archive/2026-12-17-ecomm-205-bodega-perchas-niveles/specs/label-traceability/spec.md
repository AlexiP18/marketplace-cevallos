## MODIFIED Requirements

### Requirement: SKU automático e inmutable
El backend SHALL generar el SKU de cada variante nueva, independientemente del valor provisional enviado por el cliente. Si el producto tiene código de modelo, el SKU SHALL describir la variante con el modelo, color, capellada, suela y talla (`<MODELO>-<COLOR>-<CAPELLADA>-<SUELA>-<TALLA>`) y, si ya existe, SHALL llevar el primer sufijo libre (`-2`, `-3`…). Sin código de modelo SHALL usar el formato `PV-<32 caracteres hexadecimales en mayúsculas>`. El código de barras de la variante nueva SHALL ser su SKU. PostgreSQL SHALL imponer formato y unicidad global, incluyendo variantes dadas de baja, e impedir cambios del SKU existente. Los SKU existentes SHALL conservarse.

#### Scenario: Intento de reutilizar o cambiar un SKU
- **WHEN** se intenta asignar un SKU existente o modificar el de una variante guardada
- **THEN** se rechaza la operación y se conserva la identidad original

#### Scenario: SKU de una variante nueva
- **GIVEN** el modelo VA-01 y la variante rojo, cuero, caucho, talla 38
- **WHEN** se crea la variante
- **THEN** su SKU y su código de barras son `VA-01-ROJO-CUERO-CAUCHO-38`, o `VA-01-ROJO-CUERO-CAUCHO-38-2` si ese ya existe

## ADDED Requirements

### Requirement: Registro de reimpresiones
Cada reimpresión de las etiquetas de un ingreso SHALL registrar quién la hizo, cuándo y cuántas etiquetas salieron. El historial del par y la tabla de ingresos SHALL mostrarlo.

#### Scenario: Reimprimir un ingreso
- **WHEN** el bodeguero reimprime las etiquetas de un ingreso
- **THEN** el historial de cada par del ingreso muestra la reimpresión con su nombre y la fecha
