## ADDED Requirements

### Requirement: Foto de perfil del cliente
Un cliente con sesión SHALL poder subir, encuadrar y quitar su foto de perfil desde «Perfil». La foto elegida SHALL ser JPG, PNG o WebP de hasta 5 MB y SHALL encuadrarse en un círculo con arrastre o flechas, zoom de 1 a 3 y giros de 90 grados. El servidor SHALL aceptar solo un recorte de hasta 512 KB cuyos bytes coincidan con el tipo declarado y que mida de 64 a 4096 px por lado, y SHALL guardarlo como WebP de 320 px sin metadatos. Solo el dueño SHALL poder consultar su foto.

#### Scenario: Guardar una foto encuadrada
- **GIVEN** un cliente con sesión en «Perfil»
- **WHEN** elige una foto JPG, la mueve con las flechas, la gira y pulsa «Guardar la foto»
- **THEN** la tarjeta muestra la foto en círculo y el aviso «Foto de perfil guardada.»

#### Scenario: Archivo de otro tipo
- **WHEN** el cliente elige un GIF
- **THEN** la tarjeta indica «Usa una foto JPG, PNG o WebP.» y no abre el recorte

#### Scenario: Bytes que no coinciden con el tipo
- **WHEN** la Shop API recibe un JPEG declarado como PNG
- **THEN** rechaza la foto con «El archivo no es la imagen que dice ser. Elige otra foto.»

### Requirement: Registro con ayudas en los campos
El registro SHALL mostrar un ícono en cada campo, una marca cuando el correo tiene un formato válido y el aviso del tratamiento de datos con enlace a su página. La marca no SHALL consultar si el correo ya tiene cuenta. Mientras se envía, el botón SHALL mostrar un indicador de carga sin quedar deshabilitado.

#### Scenario: Correo con formato válido
- **WHEN** el visitante escribe «nuevo@ejemplo.com»
- **THEN** el campo muestra la marca de formato válido, sin consultar el servidor
