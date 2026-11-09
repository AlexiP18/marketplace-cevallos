# Proposal

## Why

El repositorio ya conserva 17 capacidades OpenSpec, pero no fija el CLI ni valida
su estructura en CI. [ECOMM-50](https://linear.app/joel-penaloza/issue/ECOMM-50/establecer-el-flujo-openspec-con-linear-y-gitlab)
establece un flujo reproducible entre requisitos, tareas de Linear y MRs de GitLab.

## What Changes

- Fijar OpenSpec 1.16.1 como herramienta de desarrollo y generar sus skills de Codex.
- Añadir comandos npm y validación estricta en GitLab, incluidos archivos históricos.
- Documentar referencias ECOMM, artefactos, revisión, sincronización y archivo.
- Corregir propósitos, escenarios ausentes y organización de texto en las specs existentes.

## Capabilities

### New Capabilities

Ninguna. Es una configuración de herramientas y documentación.

### Modified Capabilities

Ninguna con cambios de comportamiento. Las correcciones de formato afectan
`administrator-login`, `footwear-catalog`, `label-traceability`,
`marketplace-jobs`, `security` y `warehouse-operations`, conservando sus criterios
normativos. Por ello los metadatos declaran `skip_specs: true` y no hay deltas de negocio.

## Impact

Afecta al manifiesto y lockfile raíz, CI, instrucciones y documentación del trabajo.
No modifica APIs, permisos, datos, migraciones, servicios ni despliegues existentes.
La validación documental no ejecuta los escenarios ni certifica cumplimiento funcional.
