import { presetColors } from './product-rules';

/**
 * ECOMM-186: vocabulario del calzado (estilos, suelas, capelladas y rangos de talla). ECOMM-195: también la paleta de
 * colores del taller, que usan las combinaciones de color del producto. Cada taller usa los valores
 * comunes y los propios, que no ven los demás talleres. Módulo puro: lo usan el servidor (validación de los campos del
 * producto) y el dashboard (formulario y variantes); no accede a la base de datos.
 */
export const VOCABULARY_KINDS = ['ESTILO', 'SUELA', 'CAPELLADA', 'RANGO_TALLA', 'COLOR'] as const;
export type VocabularyKind = typeof VOCABULARY_KINDS[number];

export type VocabularyOption = {
    value: string; label: string;
    /** Id de la fila del taller: un valor propio, o un común que el taller ajustó u ocultó. */
    id?: string;
    /** Valor común a todos los talleres (ECOMM-187: el taller puede ocultarlo o eliminarlo solo para él). */
    common?: boolean;
    /** ECOMM-187: no se ofrece en las listas; sigue valiendo en los productos que ya lo tienen. */
    hidden?: boolean;
    /** ECOMM-195: código HEX (#rrggbb) de un color de la paleta. */
    code?: string;
};
export type SizeRange = VocabularyOption & { from: number; to: number; /** Rango común con desde/hasta propios del taller. */ adjusted?: boolean };
export type WorkshopVocabularyValue = {
    id: string; kind: VocabularyKind; value: string; label: string; sizeFrom?: number | null; sizeTo?: number | null;
    /** ECOMM-187: oculto en las listas del taller. */
    hidden?: boolean | null;
    /** ECOMM-187: valor común que el taller eliminó; no se ofrece ni se acepta en sus productos. */
    removed?: boolean | null;
    /** ECOMM-195: código HEX de un color propio del taller. */
    colorCode?: string | null;
};
export type Vocabulary = { estilos: VocabularyOption[]; suelas: VocabularyOption[]; capelladas: VocabularyOption[]; ranges: SizeRange[]; colores: VocabularyOption[] };

/** Tallas que puede tener un rango (numeración ecuatoriana de calzado, de bebé a adulto grande). */
export const SIZE_LIMITS = { min: 15, max: 50 } as const;
export const LABEL_MAX = 60;

export const DEFAULT_ESTILOS: VocabularyOption[] = [
    { value: 'Zapatillas', label: 'Zapatillas' }, { value: 'Casual', label: 'Casual' }, { value: 'Urbano', label: 'Urbano' },
    { value: 'Botas', label: 'Botas' }, { value: 'Sandalias', label: 'Sandalias' }, { value: 'Tacones', label: 'Tacones' },
    { value: 'Flats', label: 'Flats' }, { value: 'Botas_Botines', label: 'Botas / Botines' }, { value: 'Escolares', label: 'Escolares' },
    { value: 'Bebes', label: 'Bebés' }, { value: 'Primeros_Pasos', label: 'Primeros pasos' },
];
export const DEFAULT_SUELAS: VocabularyOption[] = [{ value: 'PVC', label: 'PVC' }, { value: 'TR', label: 'TR' }, { value: 'Caucho', label: 'Caucho' }, { value: 'EVA', label: 'EVA' }];
export const DEFAULT_CAPELLADAS: VocabularyOption[] = [{ value: 'Cuero', label: 'Cuero' }, { value: 'Sintetico', label: 'Sintético' }];
/**
 * ECOMM-187: valores que ya no se ofrecen pero siguen valiendo en los productos que los tienen (la capellada «Otro»).
 * El formulario los muestra solo en esos productos, para poder quitarlos.
 */
export const LEGACY_OPTIONS: Partial<Record<VocabularyKind, VocabularyOption[]>> = { CAPELLADA: [{ value: 'Otro', label: 'Otro' }] };
export const DEFAULT_SIZE_RANGES: SizeRange[] = [
    { value: 'Pequeno_21_26', label: 'Pequeño', from: 21, to: 26 },
    { value: 'Mediano_27_36', label: 'Mediano', from: 27, to: 36 },
    { value: 'Grande_37_45', label: 'Grande', from: 37, to: 45 },
];

/**
 * ECOMM-195: colores comunes de la paleta (los predefinidos de siempre). El código del color es su nombre: las
 * combinaciones del producto guardan el nombre del color, no un código.
 */
export const DEFAULT_COLORES: VocabularyOption[] = Object.entries(presetColors).map(([name, code]) => ({ value: name, label: name, code }));

/** Valores comunes de cada clase. */
export const COMMON_OPTIONS: Record<VocabularyKind, VocabularyOption[]> = {
    ESTILO: DEFAULT_ESTILOS, SUELA: DEFAULT_SUELAS, CAPELLADA: DEFAULT_CAPELLADAS, RANGO_TALLA: DEFAULT_SIZE_RANGES, COLOR: DEFAULT_COLORES,
};

export const KIND_NOUN: Record<VocabularyKind, string> = { ESTILO: 'estilo', SUELA: 'suela', CAPELLADA: 'capellada', RANGO_TALLA: 'rango de talla', COLOR: 'color' };

/** Código guardado en el producto a partir del nombre: sin tildes ni signos («Cuero graso» → «Cuero_graso»). */
export function vocabularyValueCode(label: string) {
    return label.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, LABEL_MAX);
}

export function rangeLabel(range: Pick<SizeRange, 'label' | 'from' | 'to'>) {
    return `${range.label} (${range.from}–${range.to})`;
}

const sameValue = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * Valores comunes más los propios del taller, sin los comunes que el taller eliminó. Un rango común con desde/hasta
 * propios reemplaza al común. Los ocultos siguen en la lista con `hidden` (ECOMM-187).
 */
export function buildVocabulary(custom: readonly WorkshopVocabularyValue[]): Vocabulary {
    const own = (kind: VocabularyKind) => custom.filter(item => item.kind === kind);
    const merge = (defaults: VocabularyOption[], kind: VocabularyKind): VocabularyOption[] => {
        const rows = own(kind);
        return [
            ...defaults.flatMap(option => {
                const row = rows.find(item => sameValue(item.value, option.value));
                if (row?.removed) return [];
                return [{ ...option, common: true, hidden: Boolean(row?.hidden), ...(row ? { id: String(row.id) } : {}) }];
            }),
            ...rows.filter(item => !item.removed && !defaults.some(option => sameValue(option.value, item.value)))
                .map(item => ({ value: item.value, label: item.label, id: String(item.id), common: false, hidden: Boolean(item.hidden), ...(item.colorCode ? { code: item.colorCode } : {}) })),
        ];
    };
    const rangeRows = own('RANGO_TALLA');
    const sized = (item: WorkshopVocabularyValue) => Number.isInteger(item.sizeFrom) && Number.isInteger(item.sizeTo);
    const ranges: SizeRange[] = [
        ...DEFAULT_SIZE_RANGES.flatMap(range => {
            const row = rangeRows.find(item => item.value === range.value);
            if (row?.removed) return [];
            if (!row) return [{ ...range, common: true, hidden: false }];
            return [{ ...range, id: String(row.id), common: true, hidden: Boolean(row.hidden),
                ...(sized(row) ? { from: row.sizeFrom!, to: row.sizeTo!, adjusted: true } : {}) }];
        }),
        ...rangeRows.filter(item => !item.removed && sized(item) && !DEFAULT_SIZE_RANGES.some(range => range.value === item.value))
            .map(item => ({ value: item.value, label: item.label, from: item.sizeFrom!, to: item.sizeTo!, id: String(item.id), common: false, hidden: Boolean(item.hidden) })),
    ].sort((a, b) => a.from - b.from || a.to - b.to);
    return {
        estilos: merge(DEFAULT_ESTILOS, 'ESTILO'), suelas: merge(DEFAULT_SUELAS, 'SUELA'), capelladas: merge(DEFAULT_CAPELLADAS, 'CAPELLADA'), ranges,
        colores: merge(DEFAULT_COLORES, 'COLOR'),
    };
}

/** ECOMM-187: valores comunes que el taller eliminó, para poder restaurarlos. */
export function removedCommonOptions(custom: readonly WorkshopVocabularyValue[], kind: VocabularyKind): VocabularyOption[] {
    return COMMON_OPTIONS[kind].flatMap(option => {
        const row = custom.find(item => item.kind === kind && item.removed && sameValue(item.value, option.value));
        return row ? [{ value: option.value, label: option.label, id: String(row.id), common: true }] : [];
    });
}

/**
 * ECOMM-187: opciones que se ofrecen en un campo: las visibles, más las ocultas o heredadas que el producto ya tiene
 * (así no se pierden al guardar y se pueden quitar).
 */
export function visibleOptions<T extends VocabularyOption>(options: readonly T[], kind: VocabularyKind, selected: readonly string[] | string | null | undefined): Array<T | VocabularyOption> {
    const chosen = (Array.isArray(selected) ? selected : selected ? [selected as string] : []).map(value => value.toLowerCase());
    const isChosen = (value: string) => chosen.includes(value.toLowerCase());
    const legacy = (LEGACY_OPTIONS[kind] ?? []).filter(option => isChosen(option.value) && !options.some(item => sameValue(item.value, option.value)));
    return [...options.filter(option => !option.hidden || isChosen(option.value)), ...legacy];
}

export function optionsOf(vocabulary: Vocabulary, kind: VocabularyKind): VocabularyOption[] {
    return kind === 'ESTILO' ? vocabulary.estilos : kind === 'SUELA' ? vocabulary.suelas : kind === 'CAPELLADA' ? vocabulary.capelladas
        : kind === 'COLOR' ? vocabulary.colores : vocabulary.ranges;
}

/** Error del desde/hasta de un rango, o nada si es válido. */
export function sizeRangeError(from: unknown, to: unknown): string | undefined {
    if (!Number.isInteger(from) || !Number.isInteger(to)) return 'Escribe las tallas desde y hasta como números enteros.';
    if ((from as number) < SIZE_LIMITS.min || (to as number) > SIZE_LIMITS.max) return `Las tallas van de ${SIZE_LIMITS.min} a ${SIZE_LIMITS.max}.`;
    if ((from as number) > (to as number)) return 'La talla «desde» no puede ser mayor que «hasta».';
}

/** Rango del taller que comparte alguna talla con el que se guarda (`value` es el que se edita, si existe). */
export function overlappingRange(ranges: readonly SizeRange[], candidate: { value?: string; from: number; to: number }) {
    return ranges.find(range => range.value !== candidate.value && candidate.from <= range.to && range.from <= candidate.to);
}

/** Tallas de los rangos elegidos, sin repetir y en orden. */
export function sizesFromRanges(selected: readonly string[], ranges: readonly SizeRange[] = DEFAULT_SIZE_RANGES) {
    return [...new Set(selected.flatMap(value => {
        const range = ranges.find(item => item.value === value);
        return range ? Array.from({ length: range.to - range.from + 1 }, (_, index) => String(range.from + index)) : [];
    }))].sort((a, b) => Number(a) - Number(b));
}

export function isAllowedSize(optionName: string, selected: readonly string[], ranges: readonly SizeRange[] = DEFAULT_SIZE_RANGES) {
    if (!selected.length) return true;
    const size = Number(optionName.replace(',', '.'));
    return Number.isFinite(size) && selected.some(value => {
        const range = ranges.find(item => item.value === value);
        return range !== undefined && size >= range.from && size <= range.to;
    });
}

export function rangeForSize(optionName: string, ranges: readonly SizeRange[] = DEFAULT_SIZE_RANGES) {
    const size = Number(optionName.replace(',', '.'));
    return ranges.find(range => size >= range.from && size <= range.to)?.value;
}
