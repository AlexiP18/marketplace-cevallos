## Implementation
- [x] 1.1 Declarar el permiso por operación en `warehouse.resolver.ts` conservando `actor()` como autoridad.
- [x] 1.2 Añadir `test/warehouse-permissions.test.cjs` con el mapa operación-permiso.
- [ ] 1.3 Revisar los roles `seller-admin-*` existentes en producción.
- [ ] 1.4 Publicar MR, archivar OpenSpec y dejar la entrega pendiente en Linear hasta verificar producción.

## Evidence
`check-types` limpio; 27 pruebas de bodega/arquitectura y la prueba nueva correctas. Sin integraciones con BD/Redis ni dashboard autenticado.
