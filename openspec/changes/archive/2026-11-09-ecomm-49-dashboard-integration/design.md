## Context

La tienda y el dashboard estaban en MRs encadenados: !5 apuntaba a la rama de !4. Ambos tenían CI correcto. El usuario confirmó expresamente entregar los dos. El MR !5 se integra primero en la rama de tienda y el MR !4 agrupa la entrega a main, conservando la historia necesaria de ambos.

## Goals / Non-Goals

Preparar una versión reproducible con requisitos y evidencia enlazados; no cambiar API, permisos, stock, pagos ni datos de los negocios. No convertir errores previos generales de tsconfig.dashboard.json en una afirmación de cobertura completa.

## Decisions

- Reutilizar el pipeline de main y su verificador de entrega, sin otro token, webhook o despliegue paralelo.
- Comprobar arquitectura, entrada del dashboard y alcance del superadministrador, además de compilar servidor/dashboard/Worker integrados.
- Mantener las limitaciones ya documentadas de cuenta de almacén, móvil autenticado y chequeo independiente general de tipos del dashboard.
- Archivar este registro técnico antes de fusionar. La operación posterior y su recibo real se registran en MR/Linear para el SHA desplegado; no se marcan como realizadas por el archivo.

## Risks / Trade-offs

La adaptación de la entrada es específica al SDK Vendure 3.7.3. El despliegue aplica migraciones al arrancar y solo recupera código ante un fallo; no revierte automáticamente la base. Se solicita copia de máquina antes de actualizar y el script guarda SQL antes de activar. Se conserva la revisión activa anterior si falla la compilación.

## Validation and Delivery

Validar OpenSpec estricto, tests de arquitectura/entrada/alcance, build completo del backend integrado y CI del MR conjunto. Tras main, comprobar job deploy-production, deployment.json, SHA activo y servicios API/dashboard/tienda/Workers por HTTPS y estado systemd. Registrar en ECOMM-48 y ECOMM-49 el resultado y las comprobaciones omitidas.
