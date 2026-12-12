import { BARCODE_FIELD, LABEL_FIELD_GROUPS, LABEL_FIELDS, isImageField, isLabelField, PICKING_QR_FIELD } from '../shared/label-fields';

type UsedArea = { kind: string; field?: string; text?: string; link?: string };
export type TemplateVariable = { key: string; label: string; example: string };
export type TemplateVariableGroup = { id: string; label: string; items: TemplateVariable[] };

/**
 * ECOMM-209: variables que usa la plantilla elegida, por grupo y en el orden del catálogo, con el dato de ejemplo de la vista
 * previa. Una variable repetida en varias áreas sale una vez. «General» reúne los textos fijos y las imágenes.
 */
export function templateVariables(areas: readonly UsedArea[], example: Partial<Record<string, string>>): TemplateVariableGroup[] {
    const used = new Set(areas.flatMap(area => area.kind === 'field' && isLabelField(area.field) ? [area.field as string] : []));
    const groups = LABEL_FIELD_GROUPS.filter(group => group.id !== 'GENERAL').map(group => ({
        id: group.id as string, label: group.label,
        items: LABEL_FIELDS.filter(field => field.group === group.id && used.has(field.key)).map(field => ({
            key: field.key as string, label: field.label,
            example: field.key === PICKING_QR_FIELD || field.key === BARCODE_FIELD ? 'propio de cada caja'
                : isImageField(field.key) ? 'imagen' : (example[field.key] ?? '').trim() || 'sin dato en el ejemplo',
        })),
    }));
    const texts = [...new Set(areas.flatMap(area => area.kind === 'text' && area.text?.trim() ? [area.text.trim()] : []))];
    const images = areas.filter(area => area.kind === 'image').length;
    const general = [
        ...(texts.length ? [{ key: 'texts', label: texts.length === 1 ? 'Texto fijo' : 'Textos fijos', example: texts.join(', ') }] : []),
        ...(images ? [{ key: 'images', label: 'Imagen o ícono', example: images === 1 ? '1 en la etiqueta' : `${images} en la etiqueta` }] : []),
    ];
    return [...groups, { id: 'GENERAL', label: 'General', items: general }].filter(group => group.items.length);
}
