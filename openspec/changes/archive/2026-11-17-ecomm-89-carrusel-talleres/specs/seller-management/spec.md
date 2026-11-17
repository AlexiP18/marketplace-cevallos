## ADDED Requirements

### Requirement: Productos publicados por taller
La Shop API SHALL informar, sin sesión, cuántos productos publicados tiene cada taller activo. SHALL contar productos activos, visibles en el canal de la tienda, con alguna variante activa allí y de un único taller, igual que el catálogo público. Los talleres sin productos MUST NOT aparecer.

#### Scenario: Conteo coincidente con la página del taller
- **GIVEN** el taller Nike con cinco productos publicados
- **WHEN** la tienda consulta `workshopProductCounts`
- **THEN** recibe `{workshopSlug: "nike", products: 5}`, el mismo total que lista la página del taller
