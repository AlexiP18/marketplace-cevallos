# OpenSpec, Linear, GitLab y Oracle Cloud

Las capacidades del marketplace se describen en `specs/<capacidad>/spec.md`.
Los cambios se preparan en `changes/` y su historial terminado se conserva en
`changes/archive/`. Todo se versiona junto con el código.

| Herramienta | Responsabilidad |
| --- | --- |
| OpenSpec | Comportamiento esperado, escenarios, diseño y tareas técnicas |
| Linear, equipo ECOMM | Alcance, prioridad, responsable y estado de revisión |
| GitLab | Rama, commits, Merge Request, CI, historial de despliegues y evidencia |
| Oracle Cloud | Ejecución de API, dashboard, storefront, Workers y datos persistentes (antes boxd, hasta ECOMM-111) |

La integración nativa existente enlaza los MRs con Linear mediante el ID ECOMM.
OpenSpec se conecta mediante enlaces a los archivos del mismo MR; no necesita
otro servicio, token o webhook. Las casillas técnicas no se sincronizan
automáticamente con Linear.

## Preparación

Usa Node.js **22.13 o posterior de la rama 22**, compatible con las dependencias
del CLI fijado en `package.json` y `package-lock.json`. Desde la raíz:

```bash
npm ci
npm run spec:list
npm run spec:changes
npm run spec:validate
```

Las skills de Codex están versionadas en `.agents/skills/openspec-*`. Si el agente
ya estaba abierto, inicia una sesión en esta rama para descubrirlas. Con el CLI
instalado, los comandos pueden ejecutarse mediante `npm exec -- openspec ...`;
no hace falta una instalación global. `npm run spec:setup` regenera las skills
de Codex sin sustituir la configuración existente. Al actualizar OpenSpec,
revisa juntos el lockfile, las skills regeneradas y la validación.

## Flujo de un cambio

1. Busca o crea la tarea en Linear. Consulta las capacidades existentes y los
   requisitos transversales. Usa el mismo ID real en la rama, commits y MR.
2. Propón `ecomm-<id>-<descripcion>` con `$openspec-propose` en Codex. Esta skill
   prepara la propuesta, diseño, deltas y tareas; presenta los artefactos antes
   de aplicar. En una petición posterior usa `$openspec-apply-change <id>` para
   implementar el alcance propuesto.
3. Conserva en la propuesta el ID y enlace de Linear. Enlaza desde Linear el MR
   y los artefactos OpenSpec; actualiza las tareas conforme exista evidencia.
   Los cambios de comportamiento se expresan como deltas `ADDED`, `MODIFIED`,
   `REMOVED` o `RENAMED` de las capacidades afectadas. No reemplaces todo el
   catálogo por una nueva descripción del proyecto.
4. Ejecuta las comprobaciones del dominio y `npm run spec:validate`. Abre el MR
   con la plantilla del repositorio. Incluye `Fixes ECOMM-<id>` si completa la
   tarea o `Related to ECOMM-<id>` si es parcial; pasa Linear a **In Review**.
5. Una vez completas y verificadas las tareas, archiva y sincroniza mediante
   `$openspec-archive-change <id>` o el CLI. Revisa los cambios en `specs/`,
   elimina cualquier propósito provisional y vuelve a validar. Incluye el
   historial archivado en el mismo MR antes de combinarlo.
6. Combinar el MR y comprobar el despliegue son estados distintos de archivar
   documentos. Mantén Linear acorde con la evidencia. Un push a una rama de
   trabajo no despliega producción; el pipeline de la rama protegida `main`
   realiza el despliegue configurado en Oracle Cloud.
7. Consulta el job `deploy-production` y su artefacto `deployment.json`. Comprueba
   SHA activo, servicios y disponibilidad HTTPS según el [runbook de producción](../deploy/production/README.md).
   El informe enlaza commit, pipeline, job y OpenSpec de la versión y recoge los
   IDs ECOMM presentes en el mensaje del commit. Conserva el ID en el mensaje de
   squash/merge para facilitar esa asociación.
8. Si el alcance incluye entrega a producción, registra en Linear pipeline de
   producción, SHA, URL y evidencia antes de dar la entrega por completada.
   La integración puede cambiar estados al combinar un MR; ese estado no confirma
   disponibilidad en producción. Si falla el job, registra el fallo y revisa qué versión
   sigue activa antes de decidir recuperación o reintento. No se publican comentarios
   de despliegue en Linear desde CI: los registra el responsable o agente mediante
   la conexión existente, sin un segundo token o webhook.

La [capacidad de entrega](specs/delivery-workflow/spec.md) define estos criterios.
La conservación de los artefactos de entrega en GitLab es de un año; guarda la
evidencia necesaria antes de su vencimiento.

Equivalentes del CLI, sustituyendo el ID de ejemplo por uno real:

```bash
npm exec -- openspec new change ecomm-123-descripcion
npm exec -- openspec status --change ecomm-123-descripcion
npm exec -- openspec instructions proposal --change ecomm-123-descripcion
# Redactar los artefactos según sus instrucciones y después implementar.
npm exec -- openspec validate ecomm-123-descripcion --strict --no-interactive
npm exec -- openspec archive ecomm-123-descripcion --yes
npm run spec:validate
```

`new change` crea los metadatos, no escribe la propuesta ni implementa código.
Para cambios únicamente de herramientas, documentación o refactor sin cambio
de comportamiento, justifica la excepción en la propuesta y añade
`skip_specs: true` a `changes/<id>/.openspec.yaml`; conserva propuesta, diseño y
tareas. Al archivar esos cambios utiliza `archive <id> --skip-specs --yes`.
Las correcciones de formato del catálogo no requieren inventar deltas de negocio.

Este ajuste del flujo está registrado como [ECOMM-50](https://linear.app/joel-penaloza/issue/ECOMM-50/establecer-el-flujo-openspec-con-linear-y-gitlab).
Su [propuesta, diseño, tareas y evidencia](changes/archive/2026-11-08-ecomm-50-openspec-workflow/)
quedan archivados en esta rama; la aprobación y combinación se registran en GitLab.
La [guía del proyecto en Linear](https://linear.app/joel-penaloza/document/flujo-de-entrega-openspec-linear-gitlab-y-boxd-8b8dc54c3985)
enlaza esta documentación y el MR de configuración.
Los registros históricos, como ECOMM-40, conservan su carácter de inventario
del trabajo previo; no se presentan como propuestas redactadas antes del código.

## Validación y requisitos transversales

El job `openspec-validate` ejecuta `npm run spec:validate`: comprueba capacidades
y cambios activos en modo estricto, y exige tareas completas en los archivados.
No necesita PostgreSQL, Redis ni credenciales de Linear/GitLab. Los errores o
advertencias estrictas hacen fallar el job y evitan avanzar al despliegue dentro
de ese pipeline. Las reglas de aprobación y combinación se administran en GitLab.

[RNF-08](specs/modular-architecture/spec.md) aplica al backend, dashboard,
storefront y Worker. La [guía de arquitectura](../docs/architecture.md) identifica
responsabilidades, límites y acoplamientos pendientes. Revisa también seguridad,
canales e integridad de datos cuando afecten al cambio.

La validación documental no ejecuta los escenarios ni acredita por sí sola
cumplimiento funcional, seguridad o rendimiento. Registra las comprobaciones
reales y sus límites en el MR y deja las brechas correspondientes en Linear.

Referencia del CLI: [documentación oficial de OpenSpec](https://github.com/Fission-AI/OpenSpec/blob/main/docs/cli.md).
