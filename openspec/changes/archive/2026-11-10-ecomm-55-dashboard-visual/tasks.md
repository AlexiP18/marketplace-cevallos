## Implementation
- [x] 1.1 Actualizar tema, estilos y composición del dashboard conservando permisos y proveedores.
- [x] 1.2 Verificar build, pruebas de entrada/alcance y UI clara/oscura en escritorio y móvil.
- [x] 1.3 Publicar MR, sincronizar/archivar OpenSpec y dejar entrega pendiente en Linear hasta verificar producción.

## Evidence
Build completo del proyecto correcto (dashboard, servidor, Worker y storefront); tres pruebas de entrada/alcance correctas y build específico final del dashboard correcto. QA con sesión local de superadministrador: acceso, Vendedores y Estadísticas a 1440/390 px, sin desbordamiento global; temas seleccionados mediante el menú nativo. Se corrigieron contraste del usuario, botones/pestañas de estadísticas y cabecera móvil. Pares de tokens de texto/fondo comprobados por contraste: mínimo 5.41:1 en claro y 7.29:1 en oscuro para las combinaciones revisadas. Build de los últimos ajustes de controles nativos/gráfico correcto. MR !11 publicado en borrador; producción y cuentas de almacén no verificadas todavía. ECOMM-51 conserva hardware móvil y roles de almacén.
