## Por qué en el guardián de sesión
El cliente del dashboard (`@vendure/dashboard`) lee el canal de `localStorage` en cada petición. Su flujo de login vuelve a consultar el usuario con el canal anterior antes de elegir el del usuario nuevo.

El guardián ya envuelve `fetch` para el 401 (RNF-02), así que la corrección va ahí, sin parchear el paquete:
1. **Al iniciar sesión** (respuesta correcta de `mutation Login`) se borra el canal antes de que el dashboard consulte el usuario. Vendure elige luego el canal del usuario: el último que usó, si le pertenece, o el primero.
2. **Al cerrar sesión** se borran la sesión y el canal.
3. **Si `CurrentUserInformation` o `ChannelInformation` responden 403**, la sesión no sirve para arrancar: se borran la sesión y el canal y se recarga una sola vez, con la misma marca que el 401.
4. **Un 403 de otra pantalla** (una página para la que el usuario no tiene permiso) no cierra la sesión.

## Vistas previas
`SharpAssetPreviewStrategy` combina su configuración con `Object.assign`, así que un `undefined` reemplaza el valor por defecto. Con 1600 px explícitos, una foto de 4160×3120 genera una vista previa de 1600×1200.

Los originales no cambian. Reducirlos o quitarles el EXIF al subirlos queda como mejora aparte.
