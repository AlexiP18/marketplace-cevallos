## ADDED Requirements

### Requirement: Cambio del slug del taller
En «Mi almacén», el administrador del taller SHALL poder regenerar el slug desde el nombre del negocio. El servidor SHALL rechazar un slug con formato inválido, en uso por otro taller (actual o anterior) o igual al código o token de otro canal. Al cambiarlo, el slug anterior SHALL guardarse, el rol del almacén SHALL renombrarse y el código y el token del canal SHALL NOT cambiar. La tienda SHALL redirigir de forma permanente la página de un slug anterior a la del slug actual.

#### Scenario: Nombre nuevo
- **GIVEN** el taller «Taller Desarrollo» con slug `taller-desarrollo`
- **WHEN** cambia el nombre a «Taller Desarrollo Norte», pulsa «Regenerar» y guarda
- **THEN** su página es `/workshops/taller-desarrollo-norte` y `/workshops/taller-desarrollo` redirige a ella

#### Scenario: Slug de otro taller
- **WHEN** el taller intenta usar un slug que otro taller usa o usó antes
- **THEN** se rechaza con «El identificador URL (slug) "…" ya está en uso. Por favor elija otro.»

### Requirement: Guardar los datos del almacén desde la cabecera
En «Mi almacén», el botón «Guardar cambios» SHALL estar en la cabecera de la página y SHALL enviar el formulario de datos del taller.

#### Scenario: Guardar sin bajar
- **WHEN** el administrador cambia un dato y pulsa «Guardar cambios» en la cabecera
- **THEN** los datos se guardan y ve «Datos guardados.»
