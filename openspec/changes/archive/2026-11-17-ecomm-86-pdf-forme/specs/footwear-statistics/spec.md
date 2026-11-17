## MODIFIED Requirements

### Requirement: Exportación de informes
El administrador SHALL poder generar una vista previa en PDF de la pestaña y los filtros actuales, descargarla e imprimirla. El informe SHALL indicar el canal y período consultados. Para el superadministrador SHALL contener únicamente datos agregados, sin modelos, códigos ni SKU. Las tablas del PDF SHALL repetir su encabezado en cada página, y cada página SHALL indicar «Página X de Y». El texto SHALL poder seleccionarse y conservar tildes y ñ.

#### Scenario: Informe PDF de un almacén
- **GIVEN** un almacenista con un período y filtros seleccionados
- **WHEN** genera el informe de inventario
- **THEN** puede revisar el PDF, descargarlo e imprimirlo con las existencias y sugerencias de reposición visibles en la vista

#### Scenario: Informe PDF del superadministrador
- **GIVEN** una sesión de superadministrador
- **WHEN** genera un informe de cualquier pestaña
- **THEN** el PDF contiene únicamente las cifras generales autorizadas para ese perfil

#### Scenario: Exportación de ventas
- **GIVEN** un informe cargado con filtros aplicados
- **WHEN** se descarga el CSV de ventas
- **THEN** el archivo incluye los registros correspondientes al filtro y al período seleccionado

#### Scenario: Tabla de varias páginas
- **GIVEN** una tabla de 200 filas en el informe
- **WHEN** se genera el PDF
- **THEN** cada página muestra el encabezado de la tabla y su número de página sobre el total
