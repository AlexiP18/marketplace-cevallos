## MODIFIED Requirements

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
