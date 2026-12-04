## Context
La campaña local `apps/server/test/http-latency.campaign.ts` levanta la API compilada contra una copia de la base. En producción no se puede crear una copia ni etiquetas QR, ni iniciar sesión como personal sin exponer credenciales.

## Decisions
- Mismas operaciones de catálogo, mismos niveles (1, 5 y 10), 150 muestras y 10 calentamientos, y el mismo percentil por rango más cercano que la campaña local, para comparar las cifras.
- La lectura QR (`warehouseScanLookup`) se reemplaza por la página `/es` de la tienda: es lectura anónima y suma el renderizado de Next.js, que la campaña local no mide.
- Node 22 sin dependencias: el job no ejecuta `npm ci`.
- Job manual con `allow_failure`, para no bloquear pipelines, y el `resource_group` del despliegue, para no medir durante una activación.
- Solo HTTPS y sin credenciales en la URL; HTTP únicamente en loopback para las pruebas. No sigue redirecciones: una respuesta 3xx o de otro origen detiene la medición.
- Al primer error los workers dejan de enviar solicitudes y el job escribe un informe parcial (`complete: false`, con el error y las filas ya medidas) antes de terminar con error.

## Risks
- La latencia incluye la distancia del runner de GitLab a Ashburn, que no es la de un comprador en Ecuador.
- La carga es breve y de solo lectura. Las consultas no pasan por el límite de tasa, que solo aplica a mutaciones.
