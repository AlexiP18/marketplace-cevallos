# Proposal

## Why

[ECOMM-50](https://linear.app/joel-penaloza/issue/ECOMM-50) debe incluir boxd como
destino de entrega del mismo flujo de requisitos, implementación y revisión.
El despliegue existente registra el SHA dentro de la máquina, pero falta conservar
en GitLab una evidencia descargable que lo compruebe desde el pipeline.

## What Changes

- Añadir verificación posterior de SHA activo, servicios y rutas HTTPS públicas.
- Conservar un informe sin secretos con versión, fecha, pipeline, tarea y OpenSpec.
- Documentar cuándo registrar la entrega en Linear y cómo distinguir fallos de verificación.
- Mantener despliegue exclusivo desde main protegida, respaldos y datos compartidos existentes.

## Capabilities

### New Capabilities

- `delivery-workflow`: trazabilidad y verificación de entregas en boxd desde GitLab y Linear.

### Modified Capabilities

Ninguna capacidad de negocio cambia.

## Impact

CI, un verificador Node.js sin dependencias, sus pruebas y documentación operativa.
No modifica APIs, base de datos, migraciones ni la lógica de activación existente.
Se amplía el MR !6; no se ejecuta un nuevo despliegue de producción en esta implementación.
