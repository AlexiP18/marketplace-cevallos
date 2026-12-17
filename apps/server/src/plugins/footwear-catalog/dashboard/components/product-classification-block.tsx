import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@vendure/dashboard';
import { useEffect, useMemo } from 'react';
import { useFormContext } from 'react-hook-form';
import { ESTILO_OPTIONS_BY_TIPO } from './dependent-estilo-input';
import { MissingHint, RequiredMark, useMissingProductData } from './product-required';
import { useWorkshopVocabulary, WorkshopVocabularyManager } from './workshop-vocabulary';

const NONE = '__none__';
const GENEROS = { Hombre: 'Hombre', Mujer: 'Mujer', Unisex: 'Unisex' };
const TIPOS = { Adulto: 'Adulto', Teen: 'Teen', Nino: 'Niño', Infantil: 'Infantil' };
const paths = { genero: 'customFields.genero', tipo: 'customFields.tipo', estilo: 'customFields.estilo' } as const;

/**
 * ECOMM-185: Género, Tipo y Estilo en un bloque propio de la columna derecha (antes iban junto a los colores). Los
 * estilos dependen del tipo (o del género) y suman los propios del taller (ECOMM-186), que sirven para cualquier tipo.
 * También deja «Habilitado» activo al crear un producto.
 */
/**
 * ECOMM-208: estilos del selector. Los visibles del taller (comunes que no ocultó ni eliminó, y los propios), más el que
 * el producto ya tiene aunque esté oculto. Primero los sugeridos para el tipo o el género, en su orden, y luego el resto.
 */
export function orderedEstilos(estilos: ReadonlyArray<{ value: string; label: string; hidden?: boolean }>, filter: string | null | undefined, current: string | null | undefined) {
    const offered = estilos.filter(option => !option.hidden || option.value === current);
    const suggested = (filter ? ESTILO_OPTIONS_BY_TIPO[filter] ?? [] : []).map(item => offered.find(option => option.value === item.value)).filter((option): option is typeof offered[number] => Boolean(option));
    return [...suggested, ...offered.filter(option => !suggested.includes(option))].map(option => ({ value: option.value, label: option.label }));
}

export function ProductClassificationBlock({ creating }: { creating: boolean }) {
    const form = useFormContext();
    const { vocabulary, isLoading } = useWorkshopVocabulary();
    const genero = form.watch(paths.genero) as string | null | undefined;
    const tipo = form.watch(paths.tipo) as string | null | undefined;
    const estilo = form.watch(paths.estilo) as string | null | undefined;
    const filter = tipo || genero;
    const { missing } = useMissingProductData();
    // ECOMM-208: el selector ofrece todos los estilos que el taller dejó visibles en «Administrar» (comunes y propios),
    // no solo los comunes asociados al tipo. Los sugeridos para el tipo o el género van primero.
    const estilos = useMemo(() => orderedEstilos(vocabulary.estilos, filter, estilo), [filter, vocabulary.estilos, estilo]);
    const set = (path: string, value: string | null) => form.setValue(path, value, { shouldDirty: true, shouldValidate: true });

    useEffect(() => {
        // Un producto nuevo queda visible en la tienda salvo que el taller lo apague.
        if (creating && form.getValues('enabled') !== true) form.resetField('enabled', { defaultValue: true });
    }, [creating, form]);

    useEffect(() => {
        if (estilo && !isLoading && vocabulary.estilos.length && !estilos.some(option => option.value === estilo)) set(paths.estilo, null);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [estilo, estilos, isLoading]);

    const select = (id: string, label: string, value: string | null | undefined, items: Record<string, string>, onChange: (next: string | null) => void, placeholder: string, disabled = false, missingText?: string) =>
        <div className="space-y-1">
            <label id={`${id}-label`} className="text-sm font-medium">{label}<RequiredMark /></label>
            <Select value={value ?? NONE} onValueChange={next => onChange(!next || next === NONE ? null : String(next))} disabled={disabled} items={{ [NONE]: 'Ninguno', ...items }}>
                <SelectTrigger className={`w-full ${missingText ? 'border-destructive' : ''}`} aria-labelledby={`${id}-label`} aria-required="true" aria-invalid={missingText ? true : undefined} aria-describedby={missingText ? `${id}-missing` : undefined}><SelectValue placeholder={placeholder} /></SelectTrigger>
                <SelectContent>
                    <SelectItem value={NONE}>Ninguno</SelectItem>
                    {Object.entries(items).map(([key, text]) => <SelectItem key={key} value={key}>{text}</SelectItem>)}
                </SelectContent>
            </Select>
            <MissingHint id={`${id}-missing`} show={Boolean(missingText)}>{missingText ?? ''}</MissingHint>
        </div>;

    return <div className="space-y-4" data-product-classification>
        <p className="text-sm text-muted-foreground">Ubican el modelo en las categorías y los filtros de la tienda. Los tres son obligatorios.</p>
        {select('product-genero', 'Género', genero, GENEROS, next => set(paths.genero, next), 'Elige un género', false, missing.has('genero') ? 'Elige el género.' : undefined)}
        {select('product-tipo', 'Tipo', tipo, TIPOS, next => set(paths.tipo, next), 'Elige un tipo', false, missing.has('tipo') ? 'Elige el tipo.' : undefined)}
        <div className="space-y-1">
            {select('product-estilo', 'Estilo', estilo, Object.fromEntries(estilos.map(option => [option.value, option.label])), next => set(paths.estilo, next), 'Elige un estilo', false, missing.has('estilo') ? 'Elige el estilo.' : undefined)}
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">Aparecen los estilos visibles de tu taller{filter ? `; primero, los sugeridos para ${TIPOS[filter as keyof typeof TIPOS] ?? filter}` : ''}. Si falta uno, agrégalo con «Administrar».</p>
                <WorkshopVocabularyManager kind="ESTILO" />
            </div>
        </div>
    </div>;
}
