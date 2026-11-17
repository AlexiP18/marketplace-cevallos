## Why
ECOMM-61: https://linear.app/joel-penaloza/issue/ECOMM-61

El análisis de Redis/BullMQ encontró tres fallos que siguen en el código: los productores de la API usan la misma conexión bloqueante que los Workers (`maxRetriesPerRequest: null`) y algunas operaciones de Redis se esperan dentro de transacciones de PostgreSQL, así que una caída de Redis puede dejar reservas y pagos colgados con bloqueos abiertos; los trabajos de archivos guardan en Redis el contexto completo, con la petición HTTP y sus cabeceras de autenticación; y un error al escribir el PDF de etiquetas no tiene oyente y termina el Worker general.

## What Changes
- Conexión de productores con fallo rápido (un reintento, sin cola sin conexión y con tiempo límite por comando) para colas y FlowProducer; los Workers y QueueEvents conservan la conexión bloqueante. El tiempo límite se configura con `REDIS_COMMAND_TIMEOUT_MS` (5000 ms por defecto).
- Los trabajos guardan el contexto sin la petición HTTP, con un único auxiliar compartido por checkout y archivos.
- El PDF de etiquetas recoge los errores de escritura desde que abre el archivo; un fallo marca solo ese trabajo como fallido.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `marketplace-jobs`: resiliencia ante Redis no disponible y confidencialidad del contexto de los trabajos.

## Impact
`vendure-config.ts`, `marketplace` (opciones, reservas, archivos), `labeling` (PDF). Sin migraciones ni cambios de contrato GraphQL. Fuera de alcance: mover las operaciones de Redis fuera de las transacciones con un outbox; el reconciliador existente reconstruye desde PostgreSQL los trabajos que no lleguen a programarse.
