## ADDED Requirements

### Requirement: Tienda compilada contra la API de la misma versión
El despliegue SHALL compilar la tienda después de activar y arrancar la API de la misma versión, con sus migraciones aplicadas y después del respaldo previo. Un fallo en ese build SHALL tratarse como fallo de activación: vuelve al código anterior sin afirmar que la base de datos se revirtió.

#### Scenario: Campo nuevo de la Shop API
- **GIVEN** una versión cuya tienda consulta durante el build un campo que la API activa todavía no tiene
- **WHEN** se despliega
- **THEN** la tienda se compila contra la API nueva ya activa y el despliegue no falla por ese campo

#### Scenario: Fallo del build de la tienda
- **GIVEN** la API nueva activa
- **WHEN** falla la compilación de la tienda
- **THEN** el job falla, se vuelve al release anterior y se informa que las migraciones no se revierten
