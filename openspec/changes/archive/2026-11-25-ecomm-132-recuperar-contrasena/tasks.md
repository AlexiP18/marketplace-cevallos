## Implementation
- [x] 1.1 Servicio y mutaciones públicas de la Admin API, con vigencia de una hora y cierre de sesiones.
- [x] 1.2 Límite de intentos para pedir y usar el enlace.
- [x] 1.3 Correo `administrator-password-reset` con el enlace en el fragmento.
- [x] 1.4 Dashboard: «¿Olvidaste tu contraseña?», «Restablecer contraseña» y «Nueva contraseña».
- [x] 1.5 Pruebas y build completo (servidor, Worker y dashboard).

## Evidence
- `test/administrator-password-reset.test.cjs` (5 pruebas): respuesta neutra, solo administradores, vencimiento, cierre de sesiones, límites de intentos, enlace y reglas del formulario.
- `transactional-emails` con 18 tipos; prueba S5 actualizada con las dos operaciones limitadas. 330 pruebas en verde en serie.
- `npm run build -w server`, que incluye el dashboard, sin errores; `check-types:dashboard` sin errores propios.
- **Pendiente:**
  - prueba de punta a punta con un correo real (entrega SMTP en producción, pendiente desde ECOMM-87);
  - revisión visual del diálogo en el dashboard.
