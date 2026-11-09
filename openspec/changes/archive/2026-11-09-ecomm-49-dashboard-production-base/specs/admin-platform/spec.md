## ADDED Requirements

### Requirement: Acceso directo al dashboard compilado
El dashboard de producción SHALL conservar su ruta de montaje al abrir enlaces directos o recargar páginas, mostrando el acceso o la sección autorizada correspondiente.

#### Scenario: Acceso sin sesión
- **WHEN** un usuario sin sesión abre directamente el acceso del dashboard compilado
- **THEN** ve el formulario de inicio de sesión sin una página de ruta inexistente

#### Scenario: Recarga de una sección autorizada
- **GIVEN** un administrador autenticado y autorizado para la sección
- **WHEN** abre directamente o recarga Vendedores o Estadísticas dentro del dashboard
- **THEN** se muestra la sección bajo la misma ruta de montaje sin errores de ruta ni de contexto de alertas
