# Flujo de trabajo del marketplace: OpenSpec, Linear, GitLab y Oracle Cloud

El trabajo se organiza en el [proyecto de Linear](https://linear.app/joel-penaloza/project/marketplace-de-calzado-cevallos-vendure-0f7ee730b5f8), equipo **ECOMM**. El código y sus revisiones se conservan en [GitLab](https://gitlab.com/developer_joelpp/marketplace-cevallos).

## De una tarea a un cambio

1. Consulta Linear y reutiliza una tarea existente antes de crear otra. Especifica el problema, el resultado esperado y los criterios de aceptación. Usa las etiquetas de dominio del equipo.
2. Crea una rama desde `main` actualizada: `feat/ecomm-123-descripcion`, `fix/ecomm-123-descripcion` o `chore/ecomm-123-descripcion`. Sustituye el número por el ID real. También puedes copiar el nombre de rama que ofrece Linear.
3. Prepara el cambio OpenSpec `ecomm-123-descripcion` con propuesta, diseño y tareas; añade deltas de las capacidades cuyo comportamiento cambiará. Implementa en su dominio y registra la validación. Para herramientas o documentación sin cambio de comportamiento, declara `skip_specs: true`. Sigue [AGENTS.md](AGENTS.md), la [arquitectura](docs/architecture.md) y el [flujo de OpenSpec](openspec/README.md).
4. Registra commits con un mensaje concreto, por ejemplo `fix(warehouse): validar percha (ECOMM-123)`.
5. Publica la rama y abre un merge request hacia `main`. Enlaza la tarea, el cambio OpenSpec y las capacidades afectadas. Explica el resultado, la validación y cualquier migración o requisito de despliegue. Usa `Fixes ECOMM-123` cuando el cambio complete la tarea, o `Related to ECOMM-123` para una contribución parcial.
6. Revisa el diff y las comprobaciones y resuelve las conversaciones. Cuando las tareas de implementación estén completas, archiva el cambio OpenSpec sincronizando sus deltas y vuelve a validar. Incluye el archivo en el mismo MR y combina mediante squash. Si hay MRs encadenados, conserva la historia necesaria y combina primero la dependencia, ajustando después la rama de destino. Comprueba en Linear el estado resultante; las automatizaciones dependen de la configuración de la integración.

## Estados y evidencias

- **Backlog**: trabajo identificado que aún no se ha planificado.
- **Todo**: tarea lista para iniciar.
- **In Progress**: trabajo en curso.
- **In Review**: cambio publicado y pendiente de revisión.
- **Done**: alcance de la tarea completado con evidencia enlazada.
- **Canceled**: trabajo retirado del alcance, conservando el motivo.

Los registros históricos de implementación documentan código incorporado en Git. No certifican el cumplimiento integral de los requisitos ni el rendimiento en producción. Mantén visibles las limitaciones y las revisiones pendientes.

## Entrega en Oracle Cloud

La producción se ejecuta en una máquina de Oracle Cloud (Ashburn) desde ECOMM-111. Tras combinar en `main`
protegida, el pipeline valida OpenSpec, tipos y el verificador de entrega; después
`deploy-production` compila y activa el release según [el runbook](deploy/production/README.md).
El job comprueba el SHA activo, servicios y tienda/dashboard/API por HTTPS antes
de publicar `deployment.json` como artefacto descargable, con retención de un año.

Si la tarea de Linear incluye despliegue, registra el pipeline de producción,
SHA, URL e informe antes de cerrar esa entrega. El estado automático al combinar
el MR no sustituye esta comprobación. Si falla el despliegue, registra el fallo
y conserva pendiente la entrega aunque la implementación ya esté combinada.
Las tareas de documentación o código sin entrega no requieren simular un despliegue.

## Comprobaciones y datos

GitLab CI valida OpenSpec en modo estricto y comprueba tipos del backend y storefront con Node.js 22, sin conectar a PostgreSQL o Redis. OpenSpec también comprueba que los cambios archivados no conserven tareas pendientes. Esto no valida el dashboard, la compilación de producción ni los flujos de negocio. Las validaciones adicionales deben corresponder al cambio y a las instrucciones del proyecto; documenta cualquier validación omitida.

El pipeline debe ejecutarse correctamente en GitLab antes de exigirlo como condición de combinación.

No publiques archivos `.env`, credenciales, datos personales de clientes ni archivos generados. Describe las variables requeridas sin sus valores. Para producción consulta [MARKETPLACE.md](deploy/MARKETPLACE.md) y [SECURITY.md](deploy/SECURITY.md).

## Integración

La [integración nativa de Linear con GitLab](https://linear.app/docs/gitlab) enlaza merge requests y requiere un token de GitLab y un webhook configurados en las respectivas plataformas. No guardes el token en el repositorio. Los permisos de la integración y sus automatizaciones se administran en Linear y GitLab; enlazar una tarea manualmente no demuestra que la sincronización automática funcione.

OpenSpec queda versionado con el código y se enlaza desde Linear y el MR. No requiere otro token ni webhook. Sus tareas no se copian automáticamente a Linear: Linear mantiene planificación y revisión; `tasks.md` conserva los pasos técnicos y su evidencia.
