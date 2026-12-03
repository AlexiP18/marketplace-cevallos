## ADDED Requirements

### Requirement: Página del catálogo público en caché breve
El catálogo público SHALL guardar hasta 10 segundos la página sin stock (modelos, variantes, totales, talleres y filtros) por canal, idioma, moneda y entrada. En cada solicitud SHALL leer el stock vendible, los umbrales de venta, las perchas con saldo y el estado del taller dueño. Una consulta con filtro de disponibilidad SHALL NOT usar la página guardada. Un cambio de producto, variante, precio, opción, colección, foto, canal o estado del taller SHALL invalidarla.

#### Scenario: Stock al día con la página guardada
- **GIVEN** la portada guardada hace 3 segundos con una variante de 5 pares
- **WHEN** se vende el último par y se vuelve a pedir la portada
- **THEN** la variante aparece sin pares disponibles

#### Scenario: Taller suspendido
- **GIVEN** la portada guardada con modelos de un taller
- **WHEN** el administrador suspende el taller
- **THEN** la siguiente consulta ya no muestra sus modelos
