# Design

## Context

GitLab ya despliega main protegida a cevallos-marketplace en NYC. El script conserva
datos y secretos, crea un dump previo y guarda deployed-revision tras comprobar
servicios. ECOMM-47 documenta esa automatización; ECOMM-50 incorpora OpenSpec.

## Decisions

- Reutilizar el job y su exclusión mutua. Tras la activación, consultar por boxd
  el SHA y exigir API, Workers general/admisión y storefront activos. El CLI devuelve
  JSON con exit_code y output; el verificador exige éxito y coincidencia exacta del SHA.
- Comprobar tienda y dashboard como HTML y Shop API como GraphQL válido por HTTPS,
  con timeout, sin aceptar errores GraphQL ni redirecciones a otro origen.
- Tolerar arranques transitorios con hasta tres intentos por ruta, separados por
  dos segundos, solo ante fallos de red o HTTP 502/503/504 del mismo origen.
  El timeout de quince segundos se renueva por intento; SHA, contenido, origen y
  errores GraphQL conservan su rechazo inmediato.
- Guardar deployment.json como artefacto del job únicamente tras verificar todo.
  Incluir enlaces al commit, pipeline, job y árbol OpenSpec del SHA; recoger los IDs
  ECOMM presentes en el mensaje del commit sin ejecutar ni publicar ese mensaje.
- Mantener la integración nativa GitLab/Linear. Registrar enlace de despliegue,
  SHA e informe en la tarea; no crear otro token, webhook o sincronizador.

## Risks / Trade-offs

La comprobación acredita disponibilidad en ese instante, no una compra completa.
Un fallo externo posterior a activar puede dejar el nuevo código funcionando con
el job fallido; no se vuelve a desplegar ni se revierten datos automáticamente.
El rollback existente solo recupera código durante fallos de activación; las
migraciones incompatibles requieren recuperación operativa del respaldo.

## Validation

Pruebas del verificador ante SHA incorrecto, proceso fallido, errores HTTP/GraphQL,
origen distinto y caso válido; lint CI en GitLab; OpenSpec estricto. Ejecución de
solo lectura sobre la versión actual de boxd, sin crear pedidos ni reiniciar servicios.
