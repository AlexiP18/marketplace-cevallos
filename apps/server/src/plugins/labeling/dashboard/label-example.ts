/**
 * ECOMM-199: datos de ejemplo del lienzo. Sin una variante real se usa un modelo de muestra, con los datos y el logo
 * del almacén, para que las variables siempre muestren algo. Módulo puro.
 */
import { linkForQr, labelFields, type LabelVariant } from '../shared/label-renderer';
import { LINK_QR_FIELDS, type LabelField } from '../shared/label-fields';

export const SAMPLE_VARIANT: LabelVariant = {
    id: 'ejemplo',
    name: 'Modelo de ejemplo Negro 38',
    sku: 'MOD-001-NEGRO-CUERO-CAUCHO-38',
    priceWithTax: 4500,
    currencyCode: 'USD',
    customFields: { codigoBarras: 'MOD-001-NEGRO-CUERO-CAUCHO-38' },
    stockLevels: [],
    product: { name: 'Modelo de ejemplo', customFields: { codigo: 'MOD-001' } },
    options: [
        { name: 'Negro', group: { code: 'color' }, customFields: { colores: [{ nombre: 'Negro', codigo: '#000000' }] } },
        { name: '38', group: { code: 'talla' } },
        { name: 'Cuero', group: { code: 'capellada' } },
        { name: 'Caucho', group: { code: 'suela' } },
    ],
};

/** La variante que dibuja el lienzo: la real si hay una, con los datos del almacén cuando el producto no los trae. */
export function exampleVariant(variant: LabelVariant | undefined, warehouse: LabelVariant['businessLogo'] | undefined): LabelVariant {
    const base = variant ?? SAMPLE_VARIANT;
    return base.businessLogo?.business || !warehouse ? base : { ...base, businessLogo: warehouse };
}

/** Si la variante no tiene con qué llenar esa variable (el lienzo muestra entonces su nombre). */
export function missingExample(field: LabelField, variant: LabelVariant, link?: string): boolean {
    if (field === 'qr' || field === 'barcode') return false;
    const fields = labelFields(variant);
    if ((LINK_QR_FIELDS as readonly string[]).includes(field)) return !linkForQr(field, fields, link);
    return !fields[field as keyof typeof fields];
}
