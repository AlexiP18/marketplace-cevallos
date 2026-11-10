## Context
Vendure 3.7.3 configura el tema en vite.config.mts y carga administration.css mediante el adaptador existente. Los plugins comparten el bundle para conservar AlertsProvider. El alcance del superadministrador pertenece a navigation-scope.css y SuperadminDashboardScope.

## Decisions
Usar alabastro, terracota y navegación azul carbón con tokens semánticos claros/oscuros, incluyendo colores de gráficos. Conservar la entrada y contextos del SDK. Personalizar únicamente slots públicos y clases propias; ninguna regla debe cambiar visibilidad de permisos, canales o navegación. Mejorar marcas del acceso/cabecera y presentación de estadísticas con cambios mínimos de JSX. No añadir dependencias ni una capa de componentes sobre Vendure.

## Validation and rollout
Probar entrada/bundle y alcance de superadministrador, comprobar contraste y claro/oscuro, login y páginas autenticadas en escritorio/móvil, navegación por teclado y tablas desplazables. Ejecutar build completo. Entregar mediante MR y pipeline protegido; registrar SHA activo, servicios y deployment.json antes de cerrar Linear. Sin migraciones ni cambios de datos persistentes. Revisión de hardware físico se declara pendiente si solo se emulan viewports.
