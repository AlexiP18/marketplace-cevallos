## ADDED Requirements

### Requirement: Ubicación del taller en Google Maps
La página del taller SHALL mostrar «Ver en Google Maps» junto a la dirección cuando el taller registró un enlace válido de Google Maps y muestra su dirección. El enlace SHALL abrirse en otra pestaña.

#### Scenario: Taller con ubicación
- **GIVEN** un taller con enlace de Google Maps y dirección visible
- **WHEN** el comprador abre su página
- **THEN** ve «Ver en Google Maps» junto a la dirección y el enlace abre Google Maps en otra pestaña

#### Scenario: Dirección oculta
- **GIVEN** un taller que ocultó su dirección
- **WHEN** el comprador abre su página
- **THEN** no se muestra el enlace a Google Maps
