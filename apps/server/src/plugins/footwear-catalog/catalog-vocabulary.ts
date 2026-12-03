/**
 * ECOMM-186: vocabulario del calzado (estilos, suelas, capelladas y rangos de talla). Cada taller usa los valores
 * comunes y los propios, que no ven los demás talleres. Módulo puro: lo usan el servidor (validación de los campos del
 * producto) y el dashboard (formulario y variantes); no accede a la base de datos.
 */
export const VOCABULARY_KINDS = ['ESTILO', 'SUELA', 'CAPELLADA', 'RANGO_TALLA'] as const;
export type VocabularyKind = typeof VOCABULARY_KINDS[number];

export type VocabularyOption = { value: string; label: string; /** Id del valor propio del taller; vacío en los comunes. */ id?: string };
export type SizeRange = VocabularyOption & { from: number; to: number; /** Rango común con desde/hasta propios del taller. */ adjusted?: boolean };
export type WorkshopVocabularyValue = { id: string; kind: VocabularyKind; value: string; label: string; sizeFrom?: number | null; sizeTo?: number | null };
export type Vocabulary = { estilos: VocabularyOption[]; suelas: VocabularyOption[]; capelladas: VocabularyOption[]; ranges: SizeRange[] };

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
export const DEFAULT_CAPELLADAS: VocabularyOption[] = [{ value: 'Cuero', label: 'Cuero' }, { value: 'Sintetico', label: 'Sintético' }, { value: 'Otro', label: 'Otro' }];
export const DEFAULT_SIZE_RANGES: SizeRange[] = [
    { value: 'Pequeno_21_26', label: 'Pequeño', from: 21, to: 26 },
    { value: 'Mediano_27_36', label: 'Mediano', from: 27, to: 36 },
    { value: 'Grande_37_45', label: 'Grande', from: 37, to: 45 },
];

export const KIND_NOUN: Record<VocabularyKind, string> = { ESTILO: 'estilo', SUELA: 'suela', CAPELLADA: 'capellada', RANGO_TALLA: 'rango de talla' };

/** Código guardado en el producto a partir del nombre: sin tildes ni signos («Cuero graso» → «Cuero_graso»). */
export function vocabularyValueCode(label: string) {
    return label.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, LABEL_MAX);
}

export function rangeLabel(range: Pick<SizeRange, 'label' | 'from' | 'to'>) {
    return `${range.label} (${range.from}–${range.to})`;
}

const sameValue = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Valores comunes más los propios del taller; un rango común con desde/hasta propios reemplaza al común. */
export function buildVocabulary(custom: readonly WorkshopVocabularyValue[]): Vocabulary {
    const own = (kind: VocabularyKind) => custom.filter(item => item.kind === kind);
    const merge = (defaults: VocabularyOption[], kind: VocabularyKind) => [
        ...defaults,
        ...own(kind).filter(item => !defaults.some(option => sameValue(option.value, item.value))).map(item => ({ value: item.value, label: item.label, id: String(item.id) })),
    ];
    const rangeRows = own('RANGO_TALLA').filter(item => Number.isInteger(item.sizeFrom) && Number.isInteger(item.sizeTo));
    const ranges: SizeRange[] = [
        ...DEFAULT_SIZE_RANGES.map(range => {
            const adjusted = rangeRows.find(item => item.value === range.value);
            return adjusted ? { ...range, from: adjusted.sizeFrom!, to: adjusted.sizeTo!, id: String(adjusted.id), adjusted: true } : range;
        }),
        ...rangeRows.filter(item => !DEFAULT_SIZE_RANGES.some(range => range.value === item.value))
            .map(item => ({ value: item.value, label: item.label, from: item.sizeFrom!, to: item.sizeTo!, id: String(item.id) })),
    ].sort((a, b) => a.from - b.from || a.to - b.to);
    return { estilos: merge(DEFAULT_ESTILOS, 'ESTILO'), suelas: merge(DEFAULT_SUELAS, 'SUELA'), capelladas: merge(DEFAULT_CAPELLADAS, 'CAPELLADA'), ranges };
}

export function optionsOf(vocabulary: Vocabulary, kind: VocabularyKind): VocabularyOption[] {
    return kind === 'ESTILO' ? vocabulary.estilos : kind === 'SUELA' ? vocabulary.suelas : kind === 'CAPELLADA' ? vocabulary.capelladas : vocabulary.ranges;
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
