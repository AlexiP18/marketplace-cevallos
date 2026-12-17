## ADDED Requirements

### Requirement: Comprobante comprimido de un solo archivo
El comprobante de cada pago SHALL admitir un solo archivo: una imagen PNG, JPG o WebP, o un PDF. Una imagen de más de 300 KB, o una WebP, SHALL comprimirse en el navegador a JPG de hasta 1600 px de lado mayor y 300 KB, y SHALL enviarse y guardarse la versión comprimida. La tienda SHALL mostrar el peso antes y después. Un PDF SHALL mantener el tope de 512 KB. Si se sueltan varios archivos, la tienda SHALL avisar y no adjuntar ninguno.

#### Scenario: Foto pesada
- **WHEN** el comprador adjunta una foto JPG de 1712 KB
- **THEN** ve «Imagen comprimida: 1712 KB → X KB», con X de 300 o menos, y puede enviar el comprobante

#### Scenario: Varios archivos
- **WHEN** el comprador suelta dos imágenes en el comprobante
- **THEN** ve «Sube un solo archivo: el comprobante de este pago.» y el comprobante queda sin archivo

#### Scenario: PDF pesado
- **WHEN** el comprador adjunta un PDF de 600 KB
- **THEN** ve que el PDF supera 512 KB y que puede subirlo como foto o captura
