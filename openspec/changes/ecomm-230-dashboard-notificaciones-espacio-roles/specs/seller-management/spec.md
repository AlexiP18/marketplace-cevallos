## ADDED Requirements

### Requirement: Matriz de permisos por perfil
«Usuarios del almacén» SHALL mostrar el personal con su perfil y una matriz de solo lectura con lo que puede hacer cada perfil (Administrador, Bodeguero y Despachador) y cuántas personas lo tienen. La matriz SHALL salir de los mismos permisos con los que el servidor crea los roles y protege las acciones del almacén.

#### Scenario: Perfil de despacho
- **WHEN** el administrador revisa la matriz
- **THEN** el Despachador figura con consulta y despacho, sin bodega ni administración

#### Scenario: Sin roles personalizados
- **WHEN** el administrador revisa la matriz
- **THEN** no puede cambiar permisos desde ella; para cambiar lo que hace una persona, cambia su perfil
