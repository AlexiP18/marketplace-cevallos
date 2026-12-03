import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@vendure/dashboard';
import { useEffect, useMemo } from 'react';
import { useFormContext } from 'react-hook-form';
import { ESTILO_OPTIONS_BY_TIPO } from './dependent-estilo-input';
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
export function ProductClassificationBlock({ creating }: { creating: boolean }) {
    const form = useFormContext();
    const { vocabulary, isLoading } = useWorkshopVocabulary();
    const genero = form.watch(paths.genero) as string | null | undefined;
    const tipo = form.watch(paths.tipo) as string | null | undefined;
    const estilo = form.watch(paths.estilo) as string | null | undefined;
    const filter = tipo || genero;
    const estilos = useMemo(() => {
        if (!filter) return [];
        const common = ESTILO_OPTIONS_BY_TIPO[filter] ?? [];
        return [...common, ...vocabulary.estilos.filter(option => option.id && !common.some(item => item.value === option.value))];
    }, [filter, vocabulary.estilos]);
    const set = (path: string, value: string | null) => form.setValue(path, value, { shouldDirty: true, shouldValidate: true });

    useEffect(() => {
        // Un producto nuevo queda visible en la tienda salvo que el taller lo apague.
        if (creating && form.getValues('enabled') !== true) form.resetField('enabled', { defaultValue: true });
    }, [creating, form]);

    useEffect(() => {
        if (estilo && filter && !isLoading && !estilos.some(option => option.value === estilo)) set(paths.estilo, null);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [estilo, filter, estilos, isLoading]);

    const select = (id: string, label: string, value: string | null | undefined, items: Record<string, string>, onChange: (next: string | null) => void, placeholder: string, disabled = false) =>
        <div className="space-y-1">
            <label id={`${id}-label`} className="text-sm font-medium">{label}</label>
            <Select value={value ?? NONE} onValueChange={next => onChange(!next || next === NONE ? null : String(next))} disabled={disabled} items={{ [NONE]: 'Ninguno', ...items }}>
                <SelectTrigger className="w-full" aria-labelledby={`${id}-label`}><SelectValue placeholder={placeholder} /></SelectTrigger>
                <SelectContent>
                    <SelectItem value={NONE}>Ninguno</SelectItem>
                    {Object.entries(items).map(([key, text]) => <SelectItem key={key} value={key}>{text}</SelectItem>)}
                </SelectContent>
            </Select>
        </div>;

    return <div className="space-y-4" data-product-classification>
        <p className="text-sm text-muted-foreground">Ubican el modelo en las categorías y los filtros de la tienda.</p>
        {select('product-genero', 'Género', genero, GENEROS, next => set(paths.genero, next), 'Elige un género')}
        {select('product-tipo', 'Tipo', tipo, TIPOS, next => set(paths.tipo, next), 'Elige un tipo')}
        <div className="space-y-1">
            {select('product-estilo', 'Estilo', estilo, Object.fromEntries(estilos.map(option => [option.value, option.label])), next => set(paths.estilo, next), filter ? 'Elige un estilo' : 'Elige género o tipo', !filter)}
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">{filter ? 'Si falta tu estilo, agrégalo para tu taller.' : 'Primero elige el género o el tipo.'}</p>
                <WorkshopVocabularyManager kind="ESTILO" />
            </div>
        </div>
    </div>;
}
