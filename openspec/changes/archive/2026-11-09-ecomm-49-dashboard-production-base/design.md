## Context

Vendure 3.7.3 publica `processedBaseUrl` con fallback literal `/`. Su detección por `import.meta.url` funciona en desarrollo (`dist/bundle/chunks`) pero deja de reconocer el módulo emitido en `dashboard/assets`. El router interpreta la aplicación como si estuviera montada en `/`.

## Goals / Non-Goals

Conservar la base de Vite en producción y mantener el bundle único que corrige AlertsProvider. No modificar node_modules ni sustituir el router, la autenticación o los permisos.

## Decisions

El adaptador Vite existente transforma exclusivamente el chunk main precompilado del SDK y restaura `import.meta.env.BASE_URL` como fallback, para que Vite incorpore la base del consumidor. El reemplazo exige la entrada esperada y falla al compilar si una actualización del SDK la cambia. Una prueba usa el archivo real instalado y comprueba aislamiento y fallo ante formato incompatible.

La comprobación de producción sirve el build y abre acceso y rutas profundas con recarga. La prueba de texto y el HTTP 200 por sí solos no certifican el flujo.

## Risks / Trade-offs

La adaptación depende de la estructura de Vendure 3.7.3; revisar al actualizar. Los datos persistentes no se modifican. Se conserva la copia previa de máquina y el dump SQL automático. La entrega solo se cierra tras verificar el nuevo SHA y acceso real en boxd.
