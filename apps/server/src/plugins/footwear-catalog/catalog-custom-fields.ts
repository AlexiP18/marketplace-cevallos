import { CustomFields, Injector, LanguageCode, RequestContext } from '@vendure/core';
import type { VocabularyKind } from './catalog-vocabulary';
import { WorkshopVocabularyService } from './services/workshop-vocabulary.service';
import { configurationKey, MANUAL_PRICE_LIMITS } from './pricing';
import { COLOR_NAME_MAX, COMBINATION_NAME_MAX, MAX_COLOR_COMBINATIONS, repeatedCombinationMessage, repeatedCombinations } from './product-rules';

/** Vendure llama a `validate` con el inyector y el contexto también en las listas, aunque su tipo no lo diga. */
function vocabularyValidator(kind: VocabularyKind) {
    return ((value: string | string[] | null, injector: Injector, ctx: RequestContext) =>
        injector.get(WorkshopVocabularyService).validate(ctx, kind, value)) as (value: any) => Promise<string | undefined>;
}

export const footwearCustomFields: CustomFields = {
    Product: [
        // ECOMM-109: la propiedad «Horma» se quitó del producto (columna eliminada por migración).
        {
            name: 'combinacionesColores',
            type: 'struct',
            list: true,
            nullable: true,
            // ECOMM-185: lo pinta el bloque «Combinaciones de color» de la ficha del producto.
            ui: { component: 'hidden-dashboard-field' },
            fields: [
                { name: 'primarioNombre', type: 'string' },
                { name: 'primarioCodigo', type: 'string' },
                { name: 'secundarioNombre', type: 'string' },
                { name: 'secundarioCodigo', type: 'string' },
                { name: 'terciarioNombre', type: 'string' },
                { name: 'terciarioCodigo', type: 'string' },
                // ECOMM-195: nombre opcional de la combinación; sin nombre, la ficha la muestra como «Color N».
                { name: 'nombre', type: 'string' },
                // ECOMM-203: rangos de talla en que se fabrica esta combinación (de los de la ficha). Vacío: todos.
                { name: 'rangosTalla', type: 'string', list: true },
            ],
            validate: value => {
                if (value == null) return;
                if (!Array.isArray(value)) return 'Las combinaciones deben ser una lista.';
                if (value.length > MAX_COLOR_COMBINATIONS) return `Un producto admite hasta ${MAX_COLOR_COMBINATIONS} combinaciones de color.`;
                for (const combination of value as Array<Record<string, string | undefined>>) {
                    if (!combination.primarioNombre?.trim() || !combination.primarioCodigo?.trim()) return 'Cada combinación necesita un color primario y su código.';
                    if ((combination.nombre?.trim().length ?? 0) > COMBINATION_NAME_MAX) return `El nombre de una combinación admite hasta ${COMBINATION_NAME_MAX} caracteres.`;
                    if (Boolean(combination.secundarioNombre?.trim()) !== Boolean(combination.secundarioCodigo?.trim())) return 'El color secundario necesita nombre y código.';
                    if (Boolean(combination.terciarioNombre?.trim()) !== Boolean(combination.terciarioCodigo?.trim())) return 'El color terciario necesita nombre y código.';
                    if (combination.terciarioNombre?.trim() && !combination.secundarioNombre?.trim()) return 'Indica el color secundario antes del terciario.';
                    const ranges = (combination as { rangosTalla?: unknown }).rangosTalla;
                    if (ranges != null && (!Array.isArray(ranges) || ranges.length > 20 || ranges.some(range => typeof range !== 'string' || range.length > 40))) return 'Los rangos de talla de una combinación no son válidos.';
                }
                // ECOMM-187: una combinación no repite a otra, ni por los nombres ni por los códigos de color.
                const [repeated] = repeatedCombinations(value as Array<Record<string, string | undefined>>);
                if (repeated) return repeatedCombinationMessage(repeated);
            },
            label: [
                { languageCode: LanguageCode.es, value: 'Combinaciones de color' },
                { languageCode: LanguageCode.en, value: 'Color combinations' },
            ],
        },
        {
            name: 'codigo',
            type: 'string',
            nullable: true,
            ui: { component: 'product-code-input' },
            label: [
                { languageCode: LanguageCode.es, value: 'Código' },
                { languageCode: LanguageCode.en, value: 'Code' },
            ],
            description: [
                { languageCode: LanguageCode.es, value: 'Código del modelo, independiente del SKU de cada talla y color.' },
                { languageCode: LanguageCode.en, value: 'Model code, separate from each size and color SKU.' },
            ],
        },
        {
            name: 'genero',
            type: 'string',
            options: [
                { value: 'Hombre', label: [{ languageCode: LanguageCode.en, value: 'Hombre' }, { languageCode: LanguageCode.es, value: 'Hombre' }] },
                { value: 'Mujer', label: [{ languageCode: LanguageCode.en, value: 'Mujer' }, { languageCode: LanguageCode.es, value: 'Mujer' }] },
                { value: 'Unisex', label: [{ languageCode: LanguageCode.en, value: 'Unisex' }, { languageCode: LanguageCode.es, value: 'Unisex' }] },
            ],
            nullable: true,
            ui: { component: 'hidden-dashboard-field' },
            label: [
                { languageCode: LanguageCode.en, value: 'Género' },
                { languageCode: LanguageCode.es, value: 'Género' },
            ],
        },
        {
            name: 'tipo',
            type: 'string',
            options: [
                { value: 'Adulto', label: [{ languageCode: LanguageCode.en, value: 'Adult' }, { languageCode: LanguageCode.es, value: 'Adulto' }] },
                { value: 'Teen', label: [{ languageCode: LanguageCode.en, value: 'Teen' }, { languageCode: LanguageCode.es, value: 'Teen' }] },
                { value: 'Nino', label: [{ languageCode: LanguageCode.en, value: 'Niño' }, { languageCode: LanguageCode.es, value: 'Niño' }] },
                { value: 'Infantil', label: [{ languageCode: LanguageCode.en, value: 'Infantil' }, { languageCode: LanguageCode.es, value: 'Infantil' }] },
            ],
            nullable: true,
            ui: { component: 'hidden-dashboard-field' },
            label: [
                { languageCode: LanguageCode.en, value: 'Tipo' },
                { languageCode: LanguageCode.es, value: 'Tipo' },
            ],
        },
        {
            name: 'estilo',
            type: 'string',
            ui: { component: 'hidden-dashboard-field' },
            // ECOMM-186: valores comunes más los propios del taller (catalog-vocabulary.ts); no se comparten entre talleres.
            validate: vocabularyValidator('ESTILO'),
            nullable: true,
            label: [
                { languageCode: LanguageCode.en, value: 'Estilo' },
                { languageCode: LanguageCode.es, value: 'Estilo' },
            ],
        },
        {
            name: 'suela',
            type: 'string',
            list: true,
            ui: { component: 'hidden-dashboard-field' },
            // ECOMM-186: valores comunes más los propios del taller (catalog-vocabulary.ts); no se comparten entre talleres.
            validate: vocabularyValidator('SUELA'),
            nullable: true,
            label: [
                { languageCode: LanguageCode.en, value: 'Suela (Material)' },
                { languageCode: LanguageCode.es, value: 'Suela (Material)' },
            ],
        },
        {
            name: 'capellada',
            type: 'string',
            list: true,
            ui: { component: 'hidden-dashboard-field' },
            // ECOMM-186: valores comunes más los propios del taller (catalog-vocabulary.ts); no se comparten entre talleres.
            validate: vocabularyValidator('CAPELLADA'),
            nullable: true,
            label: [
                { languageCode: LanguageCode.en, value: 'Capellada (Material)' },
                { languageCode: LanguageCode.es, value: 'Capellada (Material)' },
            ],
        },
        {
            name: 'rangoTallas',
            type: 'string',
            list: true,
            ui: { component: 'hidden-dashboard-field' },
            // ECOMM-186: valores comunes más los propios del taller (catalog-vocabulary.ts); no se comparten entre talleres.
            validate: vocabularyValidator('RANGO_TALLA'),
            nullable: true,
            label: [
                { languageCode: LanguageCode.en, value: 'Rango de Tallas' },
                { languageCode: LanguageCode.es, value: 'Rango de Tallas' },
            ],
        },
        {
            name: 'precioBase',
            type: 'int',
            nullable: true,
            // ECOMM-185: lo pinta el bloque «Precios» de la ficha del producto.
            ui: { component: 'hidden-dashboard-field' },
            label: [{ languageCode: LanguageCode.es, value: 'Costo base por par' }],
        },
        {
            name: 'margenGanancia',
            type: 'int',
            nullable: true,
            ui: { component: 'hidden-dashboard-field' },
            label: [{ languageCode: LanguageCode.es, value: 'Margen de ganancia' }],
        },
        {
            name: 'ajustesRangoTalla',
            type: 'struct', list: true, nullable: true,
            ui: { component: 'hidden-dashboard-field' },
            fields: [
                { name: 'rangoTalla', type: 'string' },
                { name: 'ajuste', type: 'int' },
                // ECOMM-238: porcentaje de material del rango en centésimas de punto (10000 = 100 %); escala la capellada y
                // la suela. Sin dato vale 100 %. Mismos límites que MATERIAL_LIMITS en dashboard/components/variant-grid.ts.
                {
                    name: 'factorMaterial', type: 'int',
                    validate: (value: number | null | undefined) => value == null || (Number.isInteger(value) && value >= 1000 && value <= 30000)
                        ? undefined : 'El porcentaje de material de un rango de talla debe estar entre 10 % y 300 %.',
                },
            ],
            label: [{ languageCode: LanguageCode.es, value: 'Ajustes por rango de talla' }],
        },
        {
            name: 'ajustesCapellada',
            type: 'struct', list: true, nullable: true,
            ui: { component: 'hidden-dashboard-field' },
            fields: [{ name: 'capellada', type: 'string' }, { name: 'ajuste', type: 'int' }],
            label: [{ languageCode: LanguageCode.es, value: 'Ajustes por capellada' }],
        },
        {
            name: 'extrasPrecio',
            type: 'struct', list: true, nullable: true,
            ui: { component: 'hidden-dashboard-field' },
            fields: [{ name: 'nombre', type: 'string' }, { name: 'ajuste', type: 'int' }],
            label: [{ languageCode: LanguageCode.es, value: 'Extras u otros ajustes' }],
        },
        {
            name: 'ajustesSuela',
            type: 'struct',
            list: true,
            nullable: true,
            ui: { component: 'hidden-dashboard-field' },
            fields: [
                { name: 'suela', type: 'string' },
                { name: 'ajuste', type: 'int' },
            ],
            label: [
                { languageCode: LanguageCode.en, value: 'Sole price adjustments' },
                { languageCode: LanguageCode.es, value: 'Ajustes de precio por suela' },
            ],
        },
        {
            // ECOMM-239: PVP escrito a mano para una configuración; manda sobre la sugerencia de la fórmula. Límites en
            // MANUAL_PRICE_LIMITS (pricing.ts).
            name: 'preciosManuales',
            type: 'struct', list: true, nullable: true,
            ui: { component: 'hidden-dashboard-field' },
            fields: [
                { name: 'rangoTalla', type: 'string' },
                { name: 'capellada', type: 'string' },
                { name: 'suela', type: 'string' },
                {
                    name: 'precio', type: 'int',
                    validate: (value: number | null | undefined) => value != null && Number.isInteger(value) && value >= MANUAL_PRICE_LIMITS.min && value <= MANUAL_PRICE_LIMITS.max
                        ? undefined : 'Un precio manual debe estar entre $0,01 y $10.000.',
                },
            ],
            validate: (value: Array<{ rangoTalla?: string | null; capellada?: string | null; suela?: string | null } | null> | null) => {
                const keys = (value ?? []).map(item => configurationKey({ range: item?.rangoTalla, upper: item?.capellada, sole: item?.suela }));
                return new Set(keys).size === keys.length ? undefined : 'Hay dos precios manuales para la misma configuración.';
            },
            label: [{ languageCode: LanguageCode.es, value: 'Precios manuales por configuración' }],
        },
    ],
    ProductOption: [
        {
            name: 'colores',
            type: 'struct',
            list: true,
            nullable: true,
            fields: [
                { name: 'nombre', type: 'string' },
                { name: 'codigo', type: 'string' },
            ],
            validate: value => value.length <= 3 ? undefined : 'Se permite un máximo de 3 colores por combinación.',
            label: [
                { languageCode: LanguageCode.es, value: 'Colores de la opción' },
                { languageCode: LanguageCode.en, value: 'Option colors' },
            ],
        },
    ],
    ProductVariant: [
        {
            name: 'codigo',
            type: 'string',
            nullable: true,
            readonly: true,
            label: [
                { languageCode: LanguageCode.es, value: 'Código' },
                { languageCode: LanguageCode.en, value: 'Code' },
            ],
            description: [
                { languageCode: LanguageCode.es, value: 'Código heredado automáticamente del producto.' },
                { languageCode: LanguageCode.en, value: 'Code inherited automatically from the product.' },
            ],
        },
        {
            name: 'codigoBarras',
            type: 'string',
            nullable: true,
            readonly: true,
            validate: (value: string | null | undefined) => !value || /^[0-9A-Z .$/+%\-]+$/i.test(value)
                ? undefined
                : 'El código de barras solo admite letras, números, espacios y - . $ / + %.',
            label: [
                { languageCode: LanguageCode.es, value: 'Código de barras' },
                { languageCode: LanguageCode.en, value: 'Barcode' },
            ],
            description: [
                { languageCode: LanguageCode.es, value: 'Se genera automáticamente a partir del SKU.' },
                { languageCode: LanguageCode.en, value: 'Generated automatically from the SKU.' },
            ],
        },
        {
            name: 'colores',
            type: 'struct',
            list: true,
            nullable: true,
            fields: [
                // ECOMM-203: el nombre viene de la paleta del taller (ECOMM-195), no de una lista fija: antes solo admitía los
                // 12 colores comunes y rechazaba al crear variantes los colores propios («Aqua Marina»).
                { name: 'nombre', type: 'string' },
                { name: 'codigo', type: 'string' },
            ],
            validate: (value: Array<{ nombre?: string | null } | null> | null) => {
                if (!value) return;
                if (value.length > 3) return 'Se permite un máximo de 3 colores por variante.';
                if (value.some(color => (color?.nombre?.trim().length ?? 0) > COLOR_NAME_MAX)) return `El nombre de un color admite hasta ${COLOR_NAME_MAX} caracteres.`;
            },
            label: [
                { languageCode: LanguageCode.es, value: 'Colores de la variante' },
                { languageCode: LanguageCode.en, value: 'Variant colors' },
            ],
            description: [
                { languageCode: LanguageCode.es, value: 'Agrega hasta tres colores y el código de cada uno.' },
                { languageCode: LanguageCode.en, value: 'Add up to three colors and the code for each one.' },
            ],
        },
    ],
};
