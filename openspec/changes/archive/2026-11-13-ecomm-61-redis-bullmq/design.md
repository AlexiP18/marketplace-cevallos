## Conexiones
- `redis` (bloqueante): Workers, QueueEvents y el `BullMQJobQueuePlugin` de Vendure, que BullMQ exige con `maxRetriesPerRequest: null`.
- `redisProducer`: `maxRetriesPerRequest: 1`, `enableOfflineQueue: false`, `commandTimeout` = `REDIS_COMMAND_TIMEOUT_MS` (5000 por defecto). Lo usan las colas y el FlowProducer de reservas y archivos. Si Redis no responde, la operación falla en un tiempo acotado: dentro de una transacción, esta se revierte (preparación reintentable) o el error se ignora donde ya se toleraba (`remove().catch`). El reconciliador de cada minuto reprograma desde PostgreSQL.

## Contexto de los trabajos
`jobContext(ctx)` serializa el `RequestContext` y elimina `_req`. Lo usan la admisión de checkout (antes lo hacía en línea) y los archivos. Los trabajos de archivos ya encolados conservan el formato antiguo hasta que expiran (24 h); el Worker los procesa igual.

## PDF de etiquetas
Tras crear el flujo de escritura se registra `finished(output)` con un manejador y un oyente de error que aborta el bucle; al final se espera esa misma promesa. Un error de escritura borra el archivo parcial y rechaza el trabajo.

## Comprobaciones
Pruebas unitarias del contexto sin cabeceras, de las opciones de conexión y del PDF con un destino no escribible (sin caída del proceso); `test:checkout-stock` y build.
