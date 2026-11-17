## ADDED Requirements

### Requirement: Marca de la tienda en los correos
Cada correo transaccional SHALL mostrar en el encabezado el logo de la tienda, con enlace a la tienda, y en el pie su isotipo. Las imágenes SHALL ser PNG publicados por la tienda y cargados desde su URL pública. Con las imágenes bloqueadas, el encabezado SHALL mostrar «CalzArte» como texto alternativo legible.

#### Scenario: Correo con imágenes
- **WHEN** una clienta pide restablecer su contraseña
- **THEN** el correo muestra el logo de la tienda en el encabezado y el isotipo sobre «¿Necesitas ayuda?», ambos cargados desde `/brand/email/` de la tienda

#### Scenario: Imágenes bloqueadas
- **GIVEN** un cliente de correo que bloquea las imágenes
- **WHEN** abre cualquier correo de CalzArte
- **THEN** el encabezado muestra «CalzArte» en blanco sin texto superpuesto
