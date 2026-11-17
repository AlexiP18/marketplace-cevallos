## Implementation
- [x] 1.1 Ocultar «Cobros» al superadministrador.
- [x] 1.2 Bienvenida solo al entrar; «Perspectivas» accesible para el superadministrador y el almacén.
- [x] 1.3 Investigar el error de contexto en «Vendedores».
- [x] 1.4 Pruebas, tipos y validación de OpenSpec.
- [x] 1.5 Publicar MR y registrar evidencia en ECOMM-75 (MR !28).

## Evidence
- 1.1–1.2: `test/superadmin-dashboard-scope.test.cjs` (7 pruebas con `login-landing`). Navegador:
  - el superadministrador entra a `/seller-profiles` y «Cobros» no aparece;
  - «Perspectivas» abre `/` con métricas, últimos pedidos y resumen de pedidos de toda la tienda, y se mantiene al recargar;
  - «Vendedores» sigue funcionando;
  - el almacenista (jorgito) entra a `/products` y puede abrir «Perspectivas».
- 1.3: ver `design.md`. Con la página recién cargada no se reprodujo.
- No verificado: producción.
