import { useEffect, useId, useState } from 'react';
import {
    heightFor, MAX_IMAGE_SIZE, maxWidth, MIN_IMAGE_SIZE, modeOf, parseSize, presetOf, presetSize, SIZE_PRESETS, widthFor,
    type ImageSize, type SizeMode,
} from './image-size';

type Props = { src: string; width: string; height: string; onSize: (width: string, height: string) => void };

const MODES = [
    { id: 'preset', label: 'Tamaño listo' },
    { id: 'slider', label: 'Proporcional' },
    { id: 'exact', label: 'Ancho y alto' },
] as const;
const fieldClass = 'mt-1 h-10 w-full min-w-0 rounded-md border bg-background px-3 text-sm tabular-nums aria-invalid:border-destructive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

/**
 * ECOMM-219: tamaño de la imagen en «Insertar imagen» de la descripción. Reemplaza los dos campos sueltos de ancho y alto
 * de Vendure: tamaños listos, un control deslizante que mantiene la proporción, o la medida exacta.
 */
export function ImageSizeField({ src, width, height, onSize }: Props) {
    const id = useId();
    const [natural, setNatural] = useState<ImageSize | null>(null);
    const [failed, setFailed] = useState(false);
    const [mode, setMode] = useState<SizeMode>('preset');
    const [locked, setLocked] = useState(true);
    const apply = (size: ImageSize) => onSize(String(size.width), String(size.height));

    useEffect(() => {
        setNatural(null);
        setFailed(false);
        if (!src) return;
        let current = true;
        const image = new Image();
        image.onload = () => {
            if (!current || !image.naturalWidth) return;
            const loaded = { width: image.naturalWidth, height: image.naturalHeight };
            setNatural(loaded);
            const saved = { width: parseSize(width), height: parseSize(height) };
            // Una imagen recién elegida no trae medidas, o trae las del archivo, que casi siempre es más ancho que la
            // descripción: empieza en «Mediana».
            const fromFile = saved.width === loaded.width && saved.height === loaded.height || Number(width) > MAX_IMAGE_SIZE;
            if (!saved.width || !saved.height || fromFile && loaded.width > maxWidth(loaded)) {
                setMode('preset');
                apply(presetSize(loaded, 'medium'));
                return;
            }
            const size = { width: saved.width, height: saved.height };
            const next = modeOf(loaded, size);
            setMode(next);
            setLocked(next !== 'exact');
        };
        image.onerror = () => { if (current) { setFailed(true); setMode('exact'); setLocked(false); } };
        image.src = src;
        return () => { current = false; };
        // Solo al cambiar la imagen: las medidas las cambia este mismo control.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [src]);

    if (!src) return <p className="text-sm text-muted-foreground" data-image-size>Elige una imagen para definir su tamaño.</p>;

    const size = { width: parseSize(width), height: parseSize(height) };
    const selected = natural && size.width && size.height ? presetOf(natural, { width: size.width, height: size.height }) : undefined;
    function choose(next: SizeMode) {
        setMode(next);
        if (!natural) return;
        if (next === 'preset' && !selected) apply(presetSize(natural, 'medium'));
        if (next === 'slider') {
            const target = Math.min(size.width ?? maxWidth(natural), maxWidth(natural));
            apply({ width: target, height: heightFor(natural, target) });
        }
        if (next === 'exact') setLocked(true);
    }
    const changeWidth = (text: string) => {
        const value = parseSize(text);
        onSize(text, locked && natural && value ? String(heightFor(natural, value)) : height);
    };
    const changeHeight = (text: string) => {
        const value = parseSize(text);
        onSize(locked && natural && value ? String(widthFor(natural, value)) : width, text);
    };

    return <fieldset className="min-w-0 space-y-3 rounded-md border p-3" data-image-size>
        <legend className="px-1 text-sm font-medium">Tamaño en la descripción</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {MODES.map(({ id: value, label }) => <label key={value} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm has-checked:border-primary has-checked:bg-primary/10 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring has-disabled:cursor-not-allowed has-disabled:opacity-50">
                <input type="radio" name={`${id}-mode`} value={value} checked={mode === value} disabled={!natural && value !== 'exact'} onChange={() => choose(value)} className="size-4 shrink-0 accent-primary" />{label}
            </label>)}
        </div>
        {!natural && !failed && <p className="text-sm text-muted-foreground" aria-busy="true">Leyendo las medidas de la imagen…</p>}
        {failed && <p role="alert" className="text-sm text-destructive">No se pudo leer la imagen. Revisa la dirección o escribe su ancho y alto.</p>}
        {natural && mode === 'preset' && <div role="group" aria-label="Tamaño listo" className="grid grid-cols-3 gap-2">
            {SIZE_PRESETS.map(preset => {
                const option = presetSize(natural, preset.id);
                return <button key={preset.id} type="button" aria-pressed={selected === preset.id} onClick={() => apply(option)}
                    className="flex min-h-11 min-w-0 flex-col items-center justify-center rounded-md border px-2 py-1.5 text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:font-semibold">
                    {preset.label}<span className="text-xs font-normal text-muted-foreground tabular-nums">{option.width} px</span>
                </button>;
            })}
        </div>}
        {natural && mode === 'slider' && <div className="text-sm">
            <label htmlFor={`${id}-range`}>Ancho, sin cambiar la proporción</label>
            <input id={`${id}-range`} type="range" min={MIN_IMAGE_SIZE} max={maxWidth(natural)} step={1} value={size.width ?? maxWidth(natural)} className="mt-1 h-6 w-full accent-primary"
                aria-valuetext={`${size.width} por ${size.height} píxeles`} onChange={event => { const next = Number(event.target.value); apply({ width: next, height: heightFor(natural, next) }); }} />
            <div className="flex justify-between text-xs text-muted-foreground tabular-nums" aria-hidden="true"><span>{MIN_IMAGE_SIZE} px</span><span>{maxWidth(natural)} px</span></div>
        </div>}
        {mode === 'exact' && <div className="space-y-2">
            <div className="grid grid-cols-2 items-start gap-3">
                <label className="min-w-0 text-sm">Ancho (px)<input inputMode="numeric" className={fieldClass} value={width} aria-invalid={size.width === null || undefined} onChange={event => changeWidth(event.target.value)} /></label>
                <label className="min-w-0 text-sm">Alto (px)<input inputMode="numeric" className={fieldClass} value={height} aria-invalid={size.height === null || undefined} onChange={event => changeHeight(event.target.value)} /></label>
            </div>
            {natural && <label className="flex min-h-6 items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-primary" checked={locked} onChange={event => { setLocked(event.target.checked); if (event.target.checked && size.width) apply({ width: size.width, height: heightFor(natural, size.width) }); }} />Mantener la proporción</label>}
        </div>}
        <p className="text-xs text-muted-foreground" aria-live="polite" data-image-size-result>
            {size.width && size.height
                ? <>Se verá de <strong className="font-medium text-foreground tabular-nums">{size.width} × {size.height} px</strong>. {natural && modeOf(natural, { width: size.width, height: size.height }) === 'exact' && !sameShape(natural, size.width, size.height) ? 'Se recorta lo que sobra, sin deformar la foto. ' : ''}En un celular se ajusta al ancho de la pantalla.</>
                : mode === 'exact' ? `Escribe números enteros de ${MIN_IMAGE_SIZE} a ${MAX_IMAGE_SIZE}.` : ''}
        </p>
    </fieldset>;
}

const sameShape = (natural: ImageSize, width: number, height: number) => Math.abs(heightFor(natural, width) - height) <= 1;

// El modal está dentro del bundle de Vendure, que no tiene un punto de extensión para él: el ajuste
// `rich-text-image-size` de bundle-patches.ts lo busca aquí al abrirse.
(globalThis as { cevallosImageSize?: typeof ImageSizeField }).cevallosImageSize = ImageSizeField;
