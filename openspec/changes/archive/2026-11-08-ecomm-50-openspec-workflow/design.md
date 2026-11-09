# Design

## Context

Linear ya tiene el equipo ECOMM y una integración nativa con GitLab. El repositorio
mantiene 17 capacidades bajo `openspec/specs`, con seis fallos iniciales de
validación estricta. La arquitectura RNF-08 y el CI de tipos ya están establecidos.

## Goals / Non-Goals

Conservar requisitos y cambios junto al código, usar un CLI reproducible y enlazar
Linear, OpenSpec y el MR por el mismo ID. No añadir un sincronizador de tareas,
otro webhook ni un servicio en producción. No ejecutar pruebas de carga ni
convertir documentación histórica en afirmaciones de cumplimiento.

## Decisions

- Fijar `@fission-ai/openspec` 1.16.1 como devDependency. El lockfile también fija
  sus dependencias y las skills oficiales se generan con el perfil `core` de Codex.
  No se necesita una instalación global; las instrucciones usan el CLI local.
- Mantener las capacidades existentes, añadir propósitos y escenarios observables
  donde faltan, y trasladar detalles extensos a escenarios conservando su texto.
  No se cambian los criterios de negocio ni se inventa una nueva capacidad de gobierno.
- Ejecutar un job `openspec-validate` sin servicios de datos ni secretos. Valida
  specs y cambios activos; un segundo paso exige tareas completas en archivados.
  Se omiten scripts de instalación solo en este job documental; el job de tipos
  conserva su instalación existente.
- Usar `ecomm-<id>-<descripcion>` como ID del cambio y enlaces explícitos en Linear
  y la plantilla MR. La integración nativa continúa vinculando el MR por ECOMM.
  La planificación sigue en Linear y los pasos técnicos en `tasks.md`.

## Risks / Trade-offs

El CLI puede aceptar documentos cuyo código aún no cumpla los escenarios. La guía
exige evidencia del dominio y conserva brechas en Linear. Las skills generadas
evolucionan con OpenSpec; una actualización debe revisar CLI, lockfile y skills juntos.
El archivo en una rama acredita tareas completadas allí, no aprobación ni despliegue.

## Validation

Validación estricta del catálogo, del cambio y de archivos históricos; comprobación
de que el texto normativo previo se conserva; lint del YAML CI en GitLab y pipeline
del MR. No hay cambios de backend que requieran recompilar el sistema para este ajuste.
