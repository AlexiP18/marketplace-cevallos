# Integridad de etiquetas, QR y SKU

## Purpose
Definir la identidad de cada par, la unicidad de sus códigos y su lectura durante el alistamiento.

## Requirements

### Requirement: RNF-06 Identificadores públicos emitidos
Cada par etiquetado SHALL recibir un código público `SBX1:<uuid-v4>`, registrado en `label_code` con restricción UNIQUE y claves foráneas a su variante y canal. El QR no SHALL incluir claves primarias internas. Las dos copias de un mismo par SHALL compartir código; los pares distintos SHALL tener códigos distintos.

#### Scenario: Reintento del Worker
- **WHEN** se procesa de nuevo el mismo lote y posición de par
- **THEN** se conserva el código ya emitido, sin duplicar su identidad

### Requirement: Validar la emisión antes del alistamiento
Una etiqueta de un PDF suelto SHALL habilitarse solo al terminar su PDF. Los QR de un ingreso de bodega SHALL habilitarse al registrarse el ingreso, porque cada uno respalda un par contado. El escaneo SHALL exigir un código habilitado del canal y la variante requeridos, que no valide un par de otro pedido vigente. El escaneo SHALL referenciar la emisión con clave foránea y restricción única.

#### Scenario: Código inventado o de otro almacén
- **WHEN** se escanea un UUID no emitido, un PDF incompleto o una etiqueta de otro canal
- **THEN** el alistamiento se rechaza sin incrementar pares escaneados

#### Scenario: Etiqueta anterior
- **WHEN** se escanea el formato anterior `PV:<id>:<uuid>`
- **THEN** se solicita regenerar la etiqueta; los escaneos históricos conservan su registro

#### Scenario: QR de un pedido cancelado
- **GIVEN** un QR que validó un par de un pedido luego cancelado
- **WHEN** se escanea para un pedido nuevo
- **THEN** el alistamiento lo acepta

### Requirement: SKU automático e inmutable
El backend SHALL generar el SKU de cada variante nueva, aunque el cliente envíe un valor provisional. Si el producto tiene código de modelo, el SKU SHALL describir la variante con el modelo, color, capellada, suela y talla (`<MODELO>-<COLOR>-<CAPELLADA>-<SUELA>-<TALLA>`) y, si ya existe, SHALL llevar el primer sufijo libre (`-2`, `-3`…). Sin código de modelo SHALL usar el formato `PV-<32 caracteres hexadecimales en mayúsculas>`. El código de barras de la variante nueva SHALL ser su SKU.

#### Scenario: SKU de una variante nueva
- **GIVEN** el modelo VA-01 y la variante rojo, cuero, caucho, talla 38
- **WHEN** se crea la variante
- **THEN** su SKU y su código de barras son `VA-01-ROJO-CUERO-CAUCHO-38`, o `VA-01-ROJO-CUERO-CAUCHO-38-2` si ese ya existe

### Requirement: SKU único y sin cambios
PostgreSQL SHALL imponer el formato y la unicidad global del SKU, incluyendo variantes dadas de baja, e impedir cambios del SKU existente. Los SKU existentes SHALL conservarse.

#### Scenario: Intento de reutilizar o cambiar un SKU
- **WHEN** se intenta asignar un SKU existente o modificar el de una variante guardada
- **THEN** se rechaza la operación y se conserva la identidad original

### Requirement: Lectura y representación
El Worker SHALL establecer explícitamente nivel M para QR, fondo blanco y zona silenciosa mínima de cuatro módulos. El código de barras de la caja SHALL representarse en Code 128 con el SKU debajo, sin ensanchar las barras; el detalle de variante SHALL representar su Code128 sin texto inferior. El escalado de QR y barras no SHALL recortar sus módulos al exceder el área.

#### Scenario: Dispositivos de lectura compatibles
- **WHEN** el usuario abre el lector de etiquetas del dashboard
- **THEN** El dashboard SHALL ofrecer cámara con detector nativo cuando admita los formatos pedidos y un decodificador JavaScript gratuito como alternativa, ambos para QR y Code 128. La cámara SHALL utilizar HTTPS o localhost y detenerse al cerrar el lector. Un lector físico SHALL poder ingresar el código por el mismo formulario.

#### Scenario: Lectura con cámara sin detector nativo
- **GIVEN** un dispositivo sin detector nativo en HTTPS o localhost
- **WHEN** el usuario abre el lector y apunta a una etiqueta válida
- **THEN** se decodifica mediante la alternativa gratuita y se detiene la cámara al cerrar el lector

### Requirement: RF-MV-05 Worker en contenedor
Docker Compose SHALL ofrecer API y Worker como servicios distintos, con Redis y volumen de archivos compartidos. El Worker SHALL esperar a que la API termine migraciones y responda a su comprobación de salud. El contenedor SHALL incluir las bibliotecas nativas y fuentes necesarias para renderizar etiquetas.

#### Scenario: Arranque del Worker
- **WHEN** se inicia el entorno de contenedores
- **THEN** el Worker comienza a procesar etiquetas después de que la API termine las migraciones y responda a su comprobación de salud

### Requirement: Reimpresión de un ingreso con los mismos QR
Imprimir las etiquetas de un ingreso de bodega SHALL usar su mismo lote de códigos, sin crear QR nuevos. El servidor SHALL exigir que el lote sea del canal y que las etiquetas pedidas sean de su variante y no superen sus pares.

#### Scenario: Etiqueta dañada antes de pegarla
- **GIVEN** un ingreso de tres pares con sus etiquetas ya impresas
- **WHEN** el bodeguero vuelve a imprimir sus etiquetas
- **THEN** el PDF lleva los mismos tres QR y ningún código nuevo queda habilitado

#### Scenario: Más etiquetas que pares
- **WHEN** se piden cuatro etiquetas de un ingreso de tres pares
- **THEN** el servidor lo rechaza e indica cuántos pares tiene el ingreso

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

### Requirement: Registro de reimpresiones
Una caja SHALL recibir su etiqueta impresa una sola vez. Reimprimir etiquetas ya impresas SHALL quedar solo para el Administrador. Cada impresión y cada reimpresión de las etiquetas de un ingreso SHALL registrar quién la hizo, cuándo y cuántas etiquetas salieron, en el momento de descargar o imprimir. El historial del par y la tabla de ingresos SHALL mostrarlo.

#### Scenario: Reimprimir un ingreso
- **WHEN** el Administrador reimprime las etiquetas de un ingreso
- **THEN** el historial de cada par del ingreso muestra la reimpresión con su nombre y la fecha

#### Scenario: Bodeguero con un enlace ya impreso
- **GIVEN** un ingreso con todas sus etiquetas impresas
- **WHEN** el bodeguero pide su vista previa
- **THEN** el sistema responde que ya se imprimieron y que solo el Administrador puede reimprimirlas

### Requirement: Código de barras de la caja
Cada par etiquetado SHALL tener, además de su QR, un código de barras corto `SBC` + 11 cifras al azar + dígito de control, guardado en `label_code` con un índice único. No SHALL derivarse de claves internas. Una reimpresión SHALL conservar el mismo código, y un código emitido sin él SHALL recibirlo al reimprimirse. Un código repetido al emitir no SHALL abortar la transacción.

#### Scenario: Reimpresión de un ingreso
- **WHEN** se reimprime un ingreso
- **THEN** cada caja sale con el mismo QR y el mismo código de barras

#### Scenario: Código mal leído
- **WHEN** se ingresa un código `SBC` con una cifra cambiada
- **THEN** se rechaza por su dígito de control sin consultar la base y se pide leerlo de nuevo

### Requirement: Etiquetas solo para cajas de Bodega
Los códigos de caja SHALL nacer solo al registrar un ingreso en Bodega. El PDF de etiquetas SHALL llevar los códigos de un ingreso o de las cajas de Bodega de cada variante, y no SHALL pedir más etiquetas que cajas. El servidor SHALL rechazar un PDF sin ingreso ni cajas de Bodega. Cada código SHALL guardar la fecha de su primera impresión, que una reimpresión no cambia.

#### Scenario: PDF sin cajas
- **WHEN** el dashboard pide un PDF de etiquetas sin un ingreso ni las cajas de Bodega
- **THEN** el servidor responde «Las etiquetas se imprimen para cajas registradas en Bodega…» y no emite códigos

#### Scenario: Más etiquetas que cajas
- **GIVEN** una variante con 3 cajas en Bodega
- **WHEN** se piden 4 etiquetas de una por caja
- **THEN** el servidor responde que la variante tiene 3 cajas en Bodega

#### Scenario: Primera impresión
- **GIVEN** 8 cajas sin imprimir
- **WHEN** termina su PDF
- **THEN** las 8 quedan impresas y una reimpresión posterior conserva la fecha de la primera
