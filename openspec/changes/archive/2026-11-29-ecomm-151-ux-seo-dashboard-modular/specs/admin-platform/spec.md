## ADDED Requirements

### Requirement: Confirmacion accesible para acciones destructivas del dashboard
Las acciones destructivas o irreversibles en las extensiones del dashboard SHALL solicitar confirmacion mediante el componente accesible `ConfirmDialog`, con gestion de foco y estilo destructivo explicito, en lugar de usar el dialogo nativo `window.confirm()`.

#### Scenario: Confirmar o cancelar una accion destructiva
- **WHEN** un administrador o usuario de taller activa una accion de eliminacion o rechazo en el dashboard
- **THEN** se abre un dialogo modal accesible dentro de la interfaz que permite cancelar de forma segura o confirmar la operacion antes de ejecutarla en la API
