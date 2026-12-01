## Why
ECOMM-168: https://linear.app/joel-penaloza/issue/ECOMM-168

- La página de Etiquetas mostraba el editor completo debajo de las plantillas: propiedades, variables, áreas, lienzo y propiedades del área. «Generar etiquetas» quedaba al fondo.
- Se podía guardar e imprimir una plantilla sin el «QR de alistamiento». Una caja con esa etiqueta no se puede escanear en Bodega › Alistamiento.

## What Changes
- **Modal del editor:**
  - el editor completo va en un modal, con encabezado, cuerpo desplazable y pie;
  - lo abren «Nueva» y cada plantilla guardada;
  - en la página quedan las plantillas y «Generar etiquetas».
- **Botones:** «Guardar plantilla» y «Eliminar plantilla» pasan al pie del modal. «Editar área» y «Eliminar área» siguen junto a las áreas.
- **Lienzo:** se mide cuando aparece en el modal (ref con estado), ya no una sola vez al cargar la página.
- **QR de alistamiento obligatorio:**
  - en el dashboard, un aviso con «Ir a Códigos» mientras falta;
  - el botón de la variable lleva la marca «Obligatorio»;
  - sin el QR no se guarda la plantilla ni se abre la vista previa del PDF;
  - en el servidor, `LabelTemplateService.save` lo exige con `designHasPickingQr` (`shared/label-fields.ts`).

## Impact
- **Plantillas existentes:** una plantilla sin el QR no se puede volver a guardar ni imprimir desde el dashboard hasta agregarlo. En desarrollo es la n.º 2, «Etiqueta 01», del canal principal.
- **Generación de PDF:** el servidor no la bloquea, para no romper trabajos ya en cola. La bloquea el dashboard.
- **Sin migraciones.**
