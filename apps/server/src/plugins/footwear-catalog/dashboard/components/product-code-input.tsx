import { Field, FieldLabel, Input, usePage, type DashboardFormComponent, type DashboardFormComponentProps } from '@vendure/dashboard';
import { createPortal } from 'react-dom';
import { hideFieldCell } from '../../../shared/dashboard/hidden-field';
import { useProductCodeConflict } from './product-code-conflict';
import { MissingHint, RequiredMark, useMissingProductData } from './product-required';
import { useEffect, useRef, useState } from 'react';

/** Ruta de Productos del dashboard, sin suponer dónde está montado. */
const productsPath = () => window.location.pathname.replace(/\/products(?:\/.*)?$/, '/products');

export const ProductCodeInput: DashboardFormComponent = ({ value, onChange, disabled }: DashboardFormComponentProps) => {
    const [target, setTarget] = useState<HTMLElement | null>(null);
    const placeholder = useRef<HTMLSpanElement>(null);
    const { missing } = useMissingProductData();
    const empty = missing.has('codigo');
    const { entity } = usePage() as { entity?: { id?: string | number } };
    const { conflict } = useProductCodeConflict(value, entity?.id === undefined ? undefined : String(entity.id));
    const hint = empty ? 'product-code-missing' : conflict ? 'product-code-repeated' : undefined;

    useEffect(() => {
        // shortcut: Dashboard has no slot for a custom product field in DetailFormGrid; replace when it adds one.
        setTarget(document.getElementById('field-name')?.closest('.grid') as HTMLElement | null);
    }, []);

    useEffect(() => {
        if (!target) return;
        return hideFieldCell(placeholder.current);
    }, [target]);

    // ECOMM-185: mismo marcado que Nombre y Slug (Field + FieldLabel + Input) para que los tres midan y se alineen igual.
    const input = <Field className="product-code-field">
        <FieldLabel htmlFor="product-code">Código<RequiredMark /></FieldLabel>
        <Input id="product-code" value={value ?? ''} onChange={event => onChange(event.target.value)} disabled={disabled} aria-required="true"
            aria-invalid={empty || Boolean(conflict) || undefined} aria-describedby={hint} />
        <MissingHint id="product-code-missing" show={empty}>Escribe el código del modelo.</MissingHint>
        {/* ECOMM-219: cada producto del almacén lleva su propio código. */}
        <p id="product-code-repeated" role="status" className={conflict ? 'mt-1 text-xs text-destructive' : 'sr-only'}>
            {conflict && <>Ya lo usa <a href={`${productsPath()}/${conflict.id}`} target="_blank" rel="noreferrer" className="inline-flex min-h-6 items-center font-medium underline underline-offset-4">{conflict.name}</a>. Escribe otro código.</>}
        </p>
    </Field>;

    return target
        ? <><span ref={placeholder} className="product-code-portal-placeholder" />{createPortal(input, target)}</>
        : input;
};
