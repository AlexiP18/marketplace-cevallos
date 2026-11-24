## Contraseña
- **Verificación:** `UserService.updatePassword(ctx, userId, actual, nueva)` comprueba la contraseña actual con la estrategia de hash y aplica `passwordValidationStrategy` (8 a 72). Devuelve `INVALID_CREDENTIALS_ERROR` o `PASSWORD_VALIDATION_ERROR`.
- **Resultado:** la mutación devuelve `{ success, errorCode, message }` con mensajes en español. Así el dashboard no depende de los tipos de error de la Shop API.
- **Bloqueo del camino anterior:** un plugin de Apollo, en `didResolveOperation`, rechaza `updateActiveAdministrator` cuando `input.password` tiene valor: literal, variable o valor por defecto de una variable, también dentro de fragmentos. Un `password` vacío o ausente sigue funcionando, porque es lo que envía el formulario del perfil al guardar nombre o correo.
- **Campo nativo:** mientras el bloque está montado, añade `data-verified-password-change` a `<html>`, y una regla CSS oculta el campo `#field-password`. Si la extensión no cargara, el campo seguiría visible, pero la API lo rechazaría.

## Perspectivas
- **Sustitución:** el bloque `widgets` de la página `insights` se sustituye con `order: 'replace'`. Las filas leen los widgets registrados (`getDashboardWidgetRegistry`), respetan sus permisos y los ordenan: métricas, resumen, últimos pedidos y, al final, los de otras extensiones.
- **Rango de fechas:** el selector original guarda el rango en el estado de la página, que una extensión no puede leer. Por eso se sustituye también la acción `date-range-picker` por el mismo `DateRangePicker`, que comparte el rango con las filas en un pequeño almacén del módulo.
- **«Editar diseño»:** se sustituye por un componente vacío, porque la disposición ya no es editable.
- **Altos:** el gráfico de métricas se dibuja según el alto de su tarjeta, así que tiene un alto fijo de 520 px. Las demás filas crecen con su contenido: solo se desplaza la página.

## Menú contraído
Reglas bajo `[data-collapsible="icon"]`:
- el contenido y el grupo sin relleno lateral;
- el botón sin altura mínima y centrado;
- la etiqueta del grupo con `opacity: 0`;
- el activo marcado con un borde, en lugar de la barra lateral de 3 px.
