# delivery-workflow Specification

## Purpose
Vincular requisitos, trabajo revisado y versión operativa del marketplace entre OpenSpec, Linear, GitLab y el servidor de producción en Oracle Cloud.

## Requirements

### Requirement: Entrega desde código verificado
El sistema SHALL desplegar automáticamente al servidor de producción en Oracle Cloud únicamente desde main protegida, después de validar OpenSpec y las comprobaciones de CI. Las ramas de trabajo y los Merge Requests no SHALL desplegar producción.

#### Scenario: Cambio propuesto en un Merge Request
- **WHEN** se publica un MR con un cambio OpenSpec y su tarea ECOMM
- **THEN** se ejecutan las comprobaciones de CI sin activar una versión en producción

### Requirement: Confirmación de versión y disponibilidad
El job de producción SHALL exigir que el SHA registrado en el servidor de producción coincida exactamente con el commit enviado y que API, Workers y storefront estén activos. SHALL comprobar tienda y dashboard HTML y una respuesta GraphQL válida de Shop API mediante HTTPS en el mismo origen. Una discrepancia o fallo SHALL hacer fallar el job.

#### Scenario: Versión distinta a la enviada
- **WHEN** el servidor de producción informa un SHA diferente al del pipeline
- **THEN** la verificación falla y no se emite un informe de entrega verificada

#### Scenario: API responde con errores
- **WHEN** Shop API devuelve errores GraphQL aunque su estado HTTP sea 200
- **THEN** el job falla sin afirmar disponibilidad correcta

### Requirement: Evidencia de entrega vinculada
Cada entrega verificada SHALL conservar en GitLab un informe sin secretos con SHA, fecha, resultado, URL pública, enlaces al commit, pipeline, job y OpenSpec de esa versión, e IDs ECOMM presentes en el mensaje del commit. Las tareas de Linear que incluyan entrega a producción SHALL registrar el enlace al despliegue y la versión comprobada antes de dar esa entrega por completada.

#### Scenario: Entrega confirmada
- **WHEN** coinciden el SHA y todas las comprobaciones de disponibilidad
- **THEN** el job publica deployment.json y sus enlaces permiten asociar la versión con los requisitos y la tarea de Linear

### Requirement: Conservación de datos y tratamiento de fallos
Las entregas SHALL conservar secretos fuera de Git y datos persistentes entre versiones, con respaldo previo a la activación. Un fallo de verificación posterior no SHALL afirmar reversión de código o datos; el estado activo SHALL comprobarse antes de corregir o reintentar. Archivar OpenSpec no SHALL equivaler a desplegar ni completar la validación funcional.

#### Scenario: Fallo después de activar
- **WHEN** falla la verificación pública después de activar el release
- **THEN** se registra el job fallido y se revisan versión y servicios antes de decidir recuperación o reintento

### Requirement: Tienda compilada contra la API de la misma versión
El despliegue SHALL compilar la tienda después de activar y arrancar la API de la misma versión, con sus migraciones aplicadas y después del respaldo previo. Un fallo en ese build SHALL tratarse como fallo de activación: vuelve al código anterior sin afirmar que la base de datos se revirtió.

#### Scenario: Campo nuevo de la Shop API
- **GIVEN** una versión cuya tienda consulta durante el build un campo que la API activa todavía no tiene
- **WHEN** se despliega
- **THEN** la tienda se compila contra la API nueva ya activa y el despliegue no falla por ese campo

#### Scenario: Fallo del build de la tienda
- **GIVEN** la API nueva activa
- **WHEN** falla la compilación de la tienda
- **THEN** el job falla, se vuelve al release anterior y se informa que las migraciones no se revierten
