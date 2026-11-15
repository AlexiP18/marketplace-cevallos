## Implementation
- [x] 1.1 Conexión de productores con fallo rápido y conexión bloqueante solo para Workers y QueueEvents.
- [x] 1.2 Contexto de trabajos sin petición HTTP en checkout y archivos.
- [x] 1.3 Errores de escritura del PDF de etiquetas sin caída del Worker.
- [x] 1.4 Pruebas, build, documentación y validación de OpenSpec.
- [x] 1.5 Publicar MR (!14) y registrar evidencia en ECOMM-61.

## Evidence
- `test/redis-bullmq.test.cjs` (4 pruebas): contexto sin `_req` ni credenciales y deserializable; trabajos de archivos encolados sin cabeceras; opciones de conexión (productores con un reintento, sin cola sin conexión y 5000 ms; Workers con `null`); un error de escritura a mitad del PDF rechaza el trabajo sin excepción no capturada. Con el código anterior fallan la prueba de archivos y la del PDF.
- 110 pruebas unitarias del servidor; `tsc` y arquitectura correctos.
- `test:checkout-stock` y `marketplace.integration` sobre copias temporales de la base con Redis real: reservas, expiración, división, pagos, Excel y PDF correctos con la conexión de productores y el contexto nuevo.
- No verificado: comportamiento con Redis detenido en un entorno real (la cota de espera la garantiza la configuración de ioredis/BullMQ, no una prueba de caída).
