## Implementation
- [x] 1.1 Crear el rol de bodeguero o despachador sin `RoleService` y solo en el canal del almacén.
- [x] 1.2 Traducir las opciones de la variante en el PDF de etiquetas.
- [x] 1.3 Pruebas (`warehouse-users`, `label-traceability`), build y validación de OpenSpec.
- [x] 1.4 Verificación local con el almacén Nike.
- [x] 1.5 Publicar MR (!17) y registrar evidencia en ECOMM-64.

## Evidence
- 1.3: `node --test test/*.test.cjs` → 116 aprobadas. `npm run build -w server` sin errores.
- 1.4: Nike tiene administrador, bodeguero y despachador:
  - cada uno inicia sesión con sus permisos de canal (30, 4 y 2);
  - el bodeguero recibió 245 pares y validó QR en el alistamiento;
  - el despachador aprobó comprobantes y despachó 6 pedidos;
  - las 245 etiquetas regeneradas muestran la talla.
- 1.5: MR !17 (pipeline #3068686179 aprobado). Evidencia en ECOMM-64.
- No verificado: producción (sin desplegar).
