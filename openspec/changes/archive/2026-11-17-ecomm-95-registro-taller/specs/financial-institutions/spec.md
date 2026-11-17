## ADDED Requirements

### Requirement: Institución en el registro público
El registro público de talleres SHALL ofrecer «Institución financiera» como selector con buscador de las instituciones activas, sin distinguir tildes ni mayúsculas, con los bancos primero. El servidor SHALL rechazar en el registro y en la edición una institución que no esté activa en el catálogo, y SHALL guardar su nombre del catálogo.

#### Scenario: Buscar sin tildes
- **WHEN** el taller escribe «produccion» en «Institución financiera»
- **THEN** puede elegir «BANCO DE LA PRODUCCION S.A.»

#### Scenario: Institución fuera del catálogo
- **WHEN** se registra un taller con la institución «Banco Pichincha»
- **THEN** el servidor rechaza el registro y pide elegir una institución activa de la lista
