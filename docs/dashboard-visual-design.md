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

Los logos oficiales de CalzArte representan la plataforma; su asignación y procedencia se documentan en [la guía de marca](calzarte-brand.md). El acceso usa la variante tipográfica y la cabecera la tipográfica o la caja según el espacio. Los recursos se sirven desde dashboard-public, incluidos los iconos de pestaña y pantalla de inicio. Este publicDir sustituye al del SDK 3.7.3, que solo contiene favicon.png; al actualizar Vendure se deben revisar posibles recursos públicos nuevos. No sustituyen ni modifican los logos de los negocios. Se conserva la atribución de Vendure. La personalización no modifica API, permisos, importes, cálculo de métricas, filtros, exportaciones ni alcance por canal.

## Límites de mantenimiento

### Carga del dashboard y contextos

`vite.config.mts` activa `useExperimentalBundle` de la versión instalada de Vendure. La aplicación utiliza su entrada compilada y las extensiones siguen importando la API pública `@vendure/dashboard`, resuelta por el plugin hacia ese mismo bundle. Esto evita mezclar la aplicación compilada con implementaciones fuente de sus proveedores y registros.

El adaptador sustituye el generador HTML de la entrada del SDK 3.7: primero se carga su CSS base, después `src/app/styles.css` con el tema y `additionalStylesheets`, y por último el JavaScript compilado. La entrada experimental predeterminada no incluye la hoja adicional y sus colores base prevalecen sobre el tema personalizado.

El chunk main de Vendure 3.7.3 contiene la base de respaldo `/` ya compilada. Al emitir sus módulos en `dashboard/assets`, desaparece el marcador `dist/bundle` con el que el SDK deduce la base: las rutas muestran `Not Found`. El mismo adaptador restaura `import.meta.env.BASE_URL` antes del segundo build y exige el formato de entrada esperado. La prueba `npm run test:dashboard --workspace=server`, incluida en el build, comprueba el archivo real del SDK, aislamiento de otros módulos, detección de formato incompatible, identidad del bundle y orden de estilos. Debe comprobarse también el artefacto servido, porque abrir la aplicación en desarrollo no detecta este fallo.

Se reprodujo `useAlertsContext must be used within AlertsProvider` con una sesión autenticada aunque `AlertsProvider` estaba montado. Regenerar la caché de Vite permitió abrir vendedores y estadísticas, pero la recarga también dejó la aplicación en blanco. La corrección de configuración conserva la entrada compilada para comprobar el mismo árbol de contextos al navegar y al recargar. No se añade un segundo proveedor de alertas ni se modifica `node_modules` como solución permanente.

Al actualizar Vendure, repetir acceso autenticado, navegación entre vendedores/estadísticas y recarga directa de ambas rutas. La opción conserva su nombre experimental en Vendure; no debe cambiarse ni retirarse sin esas comprobaciones.

La navegación sigue siendo responsabilidad de `superadmin-scope.ts`, `superadmin-navigation.tsx` y `navigation-scope.css`. Los estilos visuales no deben mostrar elementos ocultos ni reactivar el selector de canales del superadministrador.

Se usan atributos `data-slot` y `data-sidebar` de los componentes instalados. Al actualizar Vendure, comprobar las tablas y el menú en modo expandido, contraído y móvil; esos atributos y la estructura de la cabecera pueden cambiar. El editor de etiquetas mantiene su lienzo y sus reglas propias, sin aplicar estilos globales sobre botones o imágenes.

Se completaron el build del paquete servidor (dashboard, servidor y Worker), las pruebas de arquitectura/alcance del superadministrador, la regresión de entrada y la comprobación del CSS generado. Se revisó el acceso compilado en ambos modos, a 1280 px y 390 px, sin desbordamiento horizontal. Se comprobó navegación por teclado entre los campos. La revisión corrigió el fondo del acceso en modo claro para conservar contraste. No se ejecutaron compras, cambios de stock ni cobros.

`npm run check-types:dashboard --workspace=server` tipa las extensiones con `tsconfig.dashboard.json` (target ES2022, `skipLibCheck` y condición `browser` para `bwip-js`) y se ejecuta en el CI. Solo falla por errores de este paquete: las fuentes del SDK de Vendure que el alias `@/vdb/*` incorpora al programa producen 16 errores ajenos (módulos virtuales de Vite y tipos del router), que el script cuenta y omite. Al actualizar Vendure, comprobar que ese número no crezca por un cambio propio. Las rutas con parámetros de extensiones usan `routeParams` de `plugins/shared/dashboard/routes.ts`, porque el árbol de rutas tipado se genera solo al compilar el dashboard. El build de Vendure no sustituye este chequeo.

El 8 de noviembre de 2026 se verificaron el inicio de sesión mediante el formulario, vendedores con los tres almacenes registrados y estadísticas con datos reales. Ambas rutas abrieron también mediante recarga directa, sin el error de alertas. Se comprobaron la paleta de Cevallos y el radio de las tarjetas tanto en el navegador como en el CSS de producción. El build final se realizó en una copia temporal para conservar la API de desarrollo disponible. Queda pendiente repetir esta revisión con una cuenta de almacén y el menú móvil autenticado.

## Evolución CalzArte — ECOMM-55

La paleta utiliza alabastro `#FAF8F5`, terracota `#A04018` y navegación azul carbón `#0F172A`. El modo oscuro usa superficies azul carbón y acentos de cuero claros. Los cinco colores de gráficos, popovers y textos secundarios se definen por tema; no dependen de imágenes ni fuentes externas.

Las superficies de estadísticas se aplican a secciones y contenedores, nunca a botones: el fondo de una tarjeta no debe ocultar el texto ni el estado activo de una acción. El nombre del usuario en el menú utiliza los colores de la navegación. Los filtros móviles, pestañas y exportaciones se adaptan dentro de su sección; las tablas conservan desplazamiento interno. La fila de título/acciones del SDK se envuelve en móvil mediante la relación de la cabecera flex con su `h1`; revisar ese ajuste al actualizar Vendure. El botón de creación conserva su etiqueta completa en escritorio y una etiqueta compacta en móvil.

Esta revisión conserva permisos, canales, datos, proveedores, formulario de acceso y exportaciones. No corrige los errores previos del chequeo independiente general de tipos del dashboard. La validación de roles de almacén y hardware móvil permanece en ECOMM-51 hasta contar con evidencia específica.

Validación de ECOMM-55: build completo del proyecto y build final específico del dashboard correctos; tres pruebas de entrada/alcance correctas. Navegador autenticado de superadministrador: acceso, Vendedores y Estadísticas a 1440/390 px, con tablas internas desplazables y sin desbordamiento global. Temas claro/oscuro seleccionados desde el menú de usuario; el ajuste nativo color-scheme acompaña a los controles de fecha y scrollbars. El contraste de las combinaciones semánticas comprobadas supera 4.5:1. No se realizaron escrituras de negocio, movimientos de stock ni pagos. Se restauró el tema claro tras la comprobación local. ECOMM-51 conserva hardware físico y cuentas de almacén pendientes.
