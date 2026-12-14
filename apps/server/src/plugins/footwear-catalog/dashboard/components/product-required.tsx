import { usePage } from '@vendure/dashboard';
import { CircleAlert } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { showActionToast } from '../../../shared/dashboard/action-toast';
import { publishMissingFields, useMissingFields } from '../../../shared/dashboard/required-fields';
import { missingProductData, missingProductMessage, repeatedCombinationMessage, repeatedCombinations, type ProductSection, type ProductSnapshot } from '../../product-rules';
import { repeatedCodeMessage } from '../../product-code';
import { useProductCodeConflict } from './product-code-conflict';
import { NEW_PRODUCT_FLAG } from './product-variant-matrix';

export { MissingHint, RequiredMark } from '../../../shared/dashboard/required-fields';

type FormValues = {
    translations?: Array<{ name?: string | null }>;
    assetIds?: unknown[];
    customFields?: Record<string, unknown>;
};

export function productSnapshotFromForm(values: FormValues): ProductSnapshot {
    const fields = values.customFields ?? {};
    const list = (value: unknown) => (Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : null);
    const text = (value: unknown) => (typeof value === 'string' ? value : null);
    const number = (value: unknown) => (typeof value === 'number' ? value : null);
    return {
        names: (values.translations ?? []).map(translation => translation?.name),
        codigo: text(fields.codigo),
        assetCount: values.assetIds?.length ?? 0,
        genero: text(fields.genero),
        tipo: text(fields.tipo),
        estilo: text(fields.estilo),
        combinacionesColores: Array.isArray(fields.combinacionesColores) ? fields.combinacionesColores : null,
        precioBase: number(fields.precioBase),
        rangoTallas: list(fields.rangoTallas),
        capellada: list(fields.capellada),
        suela: list(fields.suela),
        pesoParKg: number(fields.pesoParKg),
    };
}

/** Datos que faltan, para marcar cada campo; vacío hasta que el almacenista intenta guardar. */
export const useMissingProductData = useMissingFields;

const SECTION_SELECTOR: Record<ProductSection, string> = {
    principal: '#product-code',
    fotos: '[data-product-assets]',
    clasificacion: '[data-product-classification]',
    colores: '[data-product-color-combinations]',
    precios: '[data-product-pricing]',
    peso: '[data-product-pair-weight]',
};

function focusSection(section: ProductSection, key?: string) {
    const target = document.querySelector<HTMLElement>(key === 'nombre' ? '#field-name, input[name$=".name"]' : SECTION_SELECTOR[section]);
    if (!target) return;
    target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    const control = target.matches('input, button, [tabindex]') ? target : target.querySelector<HTMLElement>('input, button, [role="combobox"]');
    control?.focus({ preventScroll: true });
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * ECOMM-187: aviso de datos obligatorios de la ficha. Detiene el envío del formulario si falta algo (nombre, código,
 * foto, clasificación, colores, precios o peso) o si dos combinaciones de color se repiten, lista lo que falta con un
 * enlace a cada bloque y publica los datos pendientes para que cada bloque marque su campo. El servidor aplica las
 * mismas reglas (product-rules.ts).
 */
export function ProductRequiredGuard() {
    const anchor = useRef<HTMLDivElement>(null);
    const form = useFormContext<FormValues>();
    const { entity } = usePage() as { entity?: { id?: string | number } };
    const [attempted, setAttempted] = useState(false);
    // Se calcula en cada render: `watch()` puede devolver el mismo objeto con valores nuevos.
    const snapshot = productSnapshotFromForm(form.watch());
    const missing = missingProductData(snapshot);
    const repeated = repeatedCombinations(snapshot.combinacionesColores);
    const { conflict } = useProductCodeConflict(snapshot.codigo, entity?.id === undefined ? undefined : String(entity.id));
    const keys = missing.map(item => item.key);

    useEffect(() => { publishMissingFields(attempted, keys); });
    // Cada ficha empieza sin marcas.
    useEffect(() => () => publishMissingFields(false, []), []);

    const latest = useRef({ missing, repeated, conflict, code: snapshot.codigo ?? '', creating: !entity });
    latest.current = { missing, repeated, conflict, code: snapshot.codigo ?? '', creating: !entity };
    useEffect(() => {
        const element = anchor.current?.closest('form');
        if (!element) return;
        // Escucha en el propio <form>: corre antes que el onSubmit de React (que escucha en la raíz) y lo detiene.
        const onSubmit = (event: Event) => {
            const { missing: pending, repeated: duplicates, conflict: sameCode, code, creating } = latest.current;
            if (!pending.length && !duplicates.length && !sameCode) {
                // Al crear el producto, su ficha abrirá «Gestionar variantes» (ProductVariantsShortcut).
                if (creating) { try { sessionStorage.setItem(NEW_PRODUCT_FLAG, String(Date.now())); } catch { /* sin almacenamiento */ } }
                return;
            }
            event.preventDefault();
            event.stopPropagation();
            setAttempted(true);
            showActionToast(pending.length ? `${missingProductMessage(pending)} Completa esos datos para guardar.` : sameCode ? repeatedCodeMessage(code, sameCode.name) : repeatedCombinationMessage(duplicates[0]), 'error');
            focusSection(pending[0]?.section ?? (sameCode ? 'principal' : 'colores'), pending[0]?.key);
        };
        element.addEventListener('submit', onSubmit);
        return () => element.removeEventListener('submit', onSubmit);
    }, []);

    const visible = attempted && (missing.length > 0 || repeated.length > 0 || Boolean(conflict));
    return <div ref={anchor} data-product-required-guard>
        {visible && <div role="alert" className="flex gap-3 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">
            <CircleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
            <div className="min-w-0 space-y-1">
                <p className="font-medium">{missing.length ? 'Para guardar el producto falta completar:' : 'Para guardar el producto corrige:'}</p>
                <ul className="flex flex-wrap gap-x-3 gap-y-1">
                    {missing.map(item => <li key={item.key}>
                        <button type="button" className="text-left underline underline-offset-2 hover:text-destructive" onClick={() => focusSection(item.section, item.key)}>{capitalize(item.label)}</button>
                    </li>)}
                    {conflict && <li><button type="button" className="text-left underline underline-offset-2 hover:text-destructive" onClick={() => focusSection('principal')}>Código repetido en «{conflict.name}»</button></li>}
                    {repeated.map(item => <li key={`repeat-${item.index}`}>
                        <button type="button" className="text-left underline underline-offset-2 hover:text-destructive" onClick={() => focusSection('colores')}>Color {item.index + 1} repetido</button>
                    </li>)}
                </ul>
            </div>
        </div>}
    </div>;
}
