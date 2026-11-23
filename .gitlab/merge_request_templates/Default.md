## Tarea de Linear

<!-- Añade el enlace y el ID ECOMM real. Usa «Fixes ECOMM-123» si se completa la tarea; «Related to ECOMM-123» si es parcial. -->

## Cambio

<!-- Explica el problema y el comportamiento resultante. -->

## Validación

<!-- Indica lo comprobado, los resultados y lo pendiente. -->

## Datos y despliegue

<!-- Si aplica: migraciones, variables sin secretos, Worker, Redis y compatibilidad. -->

<!-- Producción: describir el efecto sobre API, dashboard, tienda, Workers y datos persistentes; enlazar deploy/production/README.md cuando aplique. -->

## Entrega después de combinar

<!-- Si la tarea incluye producción, completar después de ejecutar deploy-production: pipeline, SHA verificado en el servidor, URL y artefacto deployment.json. Registrar esa evidencia también en Linear. Un estado automático de Linear o un MR combinado no confirma entrega. Si no aplica, indicar el motivo. -->

## Requisitos

<!-- ID del cambio: ecomm-123-descripcion. Enlaza openspec/changes/<id>/ o su archivo y las capacidades en openspec/specs. Si no cambia comportamiento, explica el motivo y declara skip_specs: true en .openspec.yaml. -->

- [ ] El cambio OpenSpec y sus tareas corresponden al alcance y la evidencia del MR.
- [ ] `npm run spec:validate` pasa y el job `openspec-validate` está verde.
- [ ] Antes de combinar: tareas completadas, cambio archivado y deltas sincronizados cuando corresponda.
