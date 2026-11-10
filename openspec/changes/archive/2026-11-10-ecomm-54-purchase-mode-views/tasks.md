## Implementation
- [x] 1.1 Restaurar vista B2C y conmutar con B2B completo conservando idioma, filtros y carrito.
- [x] 1.2 Verificar tipos, pruebas, compilación y navegación de ambos modos.
- [x] 1.3 Publicar MR y sincronizar OpenSpec, conservando entrega pendiente en Linear hasta verificar boxd.

## Evidence
36/36 pruebas del storefront, tipos, lint y upgrade:validate correctos. Build de producción Turbopack correcto en copia temporal con las dependencias reales del workspace. Navegador es/de a 1440/390/320 px: alternancia de vistas, filtros, historial y ausencia de recarga/desbordamiento. Entradas directas en inglés y modo inválido correctos. MR !10 publicado. Entrega en producción pendiente de verificar en Linear antes de cerrar ECOMM-54.
