## Why

La comprobación real de ECOMM-49 detectó `Not Found` en el dashboard compilado de boxd, aunque HTTP y servicios responden correctamente. El bundle precompilado de Vendure pierde su ruta base al pasar por el build del proyecto.

[ECOMM-49](https://linear.app/joel-penaloza/issue/ECOMM-49/renovar-el-dashboard-y-corregir-la-carga-del-contexto-de-alertas) permanece abierto hasta verificar el acceso autenticado.

## What Changes

- Conservar la base configurada del dashboard en el segundo build del bundle.
- Comprobar la adaptación al SDK instalado y validar rutas directas del artefacto de producción.
- Conservar los contextos compartidos, estilos y permisos existentes.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `admin-platform`: acceso y recarga directa del dashboard compilado bajo su ruta de montaje.

## Impact

Adaptador Vite, prueba de entrada ejecutada también en CI, documentación de acoplamiento y evidencia de ECOMM-49. Sin cambios en API, datos, migraciones, dependencias ni reglas de negocio. Se publica por MR y pipeline protegido de main; el recibo de HTTP se complementa con navegador autenticado.
