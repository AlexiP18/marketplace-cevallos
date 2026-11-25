## ADDED Requirements

### Requirement: Configuración de producción sin modo de desarrollo
El servidor no SHALL arrancar en modo de desarrollo (`APP_ENV=dev`) si su origen público configurado es https y no es local. El IDE de GraphQL SHALL registrarse solo en desarrollo.

#### Scenario: Error de configuración
- **GIVEN** `APP_ENV=dev` y `PUBLIC_API_ORIGIN=https://marketplace-cevallos.com`
- **WHEN** el servidor arranca
- **THEN** se detiene con «APP_ENV=dev no se permite con un PUBLIC_API_ORIGIN público»
