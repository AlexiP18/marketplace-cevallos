# Diseño visual de la administración

El dashboard conserva las pantallas y los controles de Vendure 3.7.3. La identidad de Cevallos se configura mediante el tema público de `vendureDashboardPlugin` en `apps/server/vite.config.mts`: fondos, superficies, texto, acciones, navegación y gráficos tienen variantes claras y oscuras.

## Herramientas elegidas

Se consultó `devtools_graph.query_graph` del baúl `devtools-kit` y las fichas de shadcn/ui y Lucide. Ambos ya forman parte del dashboard y permiten conservar el comportamiento accesible de sus controles sin añadir dependencias. La integración sigue la [API de temas de Vendure](https://docs.vendure.io/current/framework/extending-the-dashboard/theming), contrastada con los tipos de la versión instalada.

| Pieza | Responsabilidad |
| --- | --- |
| `vite.config.mts`, opción `theme` | Paleta de los dos modos e inclusión del CSS adicional. |
| `multivendor/dashboard/administration.css` | Superficies, tabla nativa, navegación activa y ajustes móviles. |
| `multivendor/dashboard/warehouse-login-intro.tsx` | Identidad en acceso y cabecera, conservando el formulario y sus errores. |
| `statistics/dashboard/statistics-page.tsx` | Tarjetas con iconos, cabecera y gráfico que consumen los tokens del tema. |

El icono de tienda representa la plataforma; no sustituye ni modifica los logos de los negocios. Se conserva la atribución de Vendure. La personalización no modifica API, permisos, importes, cálculo de métricas, filtros, exportaciones ni alcance por canal.

## Límites de mantenimiento

La navegación sigue siendo responsabilidad de `superadmin-scope.ts`, `superadmin-navigation.tsx` y `navigation-scope.css`. Los estilos visuales no deben mostrar elementos ocultos ni reactivar el selector de canales del superadministrador.

Se usan atributos `data-slot` y `data-sidebar` de los componentes instalados. Al actualizar Vendure, comprobar las tablas y el menú en modo expandido, contraído y móvil; esos atributos y la estructura de la cabecera pueden cambiar. El editor de etiquetas mantiene su lienzo y sus reglas propias, sin aplicar estilos globales sobre botones o imágenes.

Se completaron el build del paquete servidor (dashboard, servidor y Worker), las seis pruebas de arquitectura/alcance del superadministrador y la comprobación del CSS generado. Se revisó el acceso compilado en ambos modos, a 1280 px y 390 px, sin desbordamiento horizontal. Se comprobó navegación por teclado entre los campos. La revisión corrigió el fondo del acceso en modo claro para conservar contraste. No se ejecutaron compras, cambios de stock ni cobros.

El chequeo independiente `tsc --project tsconfig.dashboard.json --noEmit` sigue detectando problemas previos: ese archivo no define un target moderno ni omite las declaraciones de dependencias; también hay errores existentes en editores de catálogo, tipos de rutas y declaraciones GraphQL. El build de Vendure no sustituye ese chequeo. Su corrección general queda fuera del cambio visual.

En la sesión de cierre los servicios locales de API y base de datos están apagados. Queda pendiente revisar vendedores y estadísticas con datos reales, incluyendo el menú móvil y una cuenta de almacén. El acceso se inspecciona como vista estática, sin simular una autenticación correcta.
