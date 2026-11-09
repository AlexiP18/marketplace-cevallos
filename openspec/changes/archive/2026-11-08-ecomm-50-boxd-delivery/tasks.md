## 1. Integración de entrega

- [x] 1.1 Implementar y probar la verificación de versión, servicios y rutas públicas, y el informe del job.
- [x] 1.2 Documentar el flujo de las cuatro herramientas y la evidencia necesaria en Linear.

## 2. Validación y publicación

- [x] 2.1 Validar OpenSpec, pruebas y YAML CI, y comprobar boxd mediante consultas de solo lectura.
- [x] 2.2 Actualizar el alcance y los enlaces de MR !6, ECOMM-50 y la guía de Linear con la evidencia de implementación.

La combinación y ejecución del nuevo job de producción requieren la entrega posterior
a main; no se presentan como realizadas por estas tareas de implementación.

## Evidencia

- `npm run test:deployment`: nueve pruebas correctas.
- OpenSpec estricto: cambio y capacidades válidos; lint CI de GitLab válido, sin errores ni advertencias.
- Verificador ejecutado contra boxd el 2026-11-09 UTC: SHA `64a1bd933a670b6bb4895717ce76f6b050958edc`, servicios activos y tres rutas HTTP 200 con respuesta GraphQL válida. No se desplegó código ni se modificaron datos.
- MR !6, ECOMM-50 y guía de Linear actualizados para las cuatro herramientas. La publicación del commit y el pipeline de MR acompañan la entrega para revisión; la activación de producción queda pendiente de combinar.

- Corrección de revisión: reintentos acotados para red y HTTP 502/503/504 durante el arranque; `npm run test:deployment` pasa diez pruebas, incluida recuperación y agotamiento de reintentos sin repetir errores deterministas.
