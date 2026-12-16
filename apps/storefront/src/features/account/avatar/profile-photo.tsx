'use client';

import {ImagePlus, Loader2, RotateCw, Trash2, UploadCloud, ZoomIn, ZoomOut} from 'lucide-react';
import {useTranslations} from 'next-intl';
import {type KeyboardEvent, type PointerEvent, useEffect, useId, useRef, useState} from 'react';
import {Button} from '@/components/ui/button';
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from '@/components/ui/card';
import {cn} from '@/lib/utils';
import {removeCustomerAvatarAction, saveCustomerAvatarAction} from './actions';
import {MAX_UPLOAD_BYTES, MAX_ZOOM, MIN_ZOOM, OUTPUT_SIZE, clampOffset, clampZoom, cropFrame, dataUrlBytes, outputTransform, sourceProblem} from './avatar-crop-model.mjs';

const VIEW = 256;

interface Source {url: string; image: HTMLImageElement; width: number; height: number; name: string}

/** Recorte en un lienzo de 320 px: WebP si el navegador lo genera, si no JPEG; menos calidad si pasa de 512 KB. */
function exportCrop(source: Source, rotation: number, zoom: number, offset: {x: number; y: number}): string {
    const canvas = document.createElement('canvas');
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('canvas');
    const transform = outputTransform({width: source.width, height: source.height, rotation, zoom, view: VIEW, offset});
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
    context.imageSmoothingQuality = 'high';
    context.translate(transform.translateX, transform.translateY);
    context.rotate(transform.rotate);
    context.scale(transform.scale, transform.scale);
    context.drawImage(source.image, transform.drawX, transform.drawY);
    let image = canvas.toDataURL('image/webp', 0.9);
    if (!image.startsWith('data:image/webp')) image = canvas.toDataURL('image/jpeg', 0.9);
    if (dataUrlBytes(image) > MAX_UPLOAD_BYTES) image = canvas.toDataURL('image/jpeg', 0.75);
    return image;
}

/**
 * ECOMM-228: foto de perfil del cliente, con el estilo «File Upload 05». Se elige o se arrastra una foto, se encuadra
 * en un círculo (arrastre o flechas, zoom y giro) y se guarda recortada a 320 px. La foto original no sale del navegador.
 */
export function ProfilePhoto({image: initial, name}: {image: string | null; name: string}) {
    const t = useTranslations('Account');
    const inputId = useId();
    const hintId = useId();
    const inputRef = useRef<HTMLInputElement>(null);
    const [image, setImage] = useState(initial);
    const [source, setSource] = useState<Source | null>(null);
    const [zoom, setZoom] = useState(1);
    const [rotation, setRotation] = useState(0);
    const [offset, setOffset] = useState({x: 0, y: 0});
    const [over, setOver] = useState(false);
    const [busy, setBusy] = useState<'save' | 'remove' | null>(null);
    const [message, setMessage] = useState<{kind: 'error' | 'success'; text: string} | null>(null);
    const drag = useRef<{x: number; y: number} | null>(null);
    const cropRef = useRef<HTMLDivElement>(null);

    useEffect(() => () => { if (source) URL.revokeObjectURL(source.url); }, [source]);
    // Con la foto abierta, el foco pasa al recorte: las flechas ya la mueven.
    useEffect(() => { if (source) cropRef.current?.focus(); }, [source]);

    const frame = source ? cropFrame({width: source.width, height: source.height, rotation, zoom, view: VIEW}) : null;
    const move = (next: {x: number; y: number}, nextFrame = frame) => { if (nextFrame) setOffset(clampOffset(next, nextFrame)); };
    const changeZoom = (value: number) => {
        const next = clampZoom(value);
        setZoom(next);
        if (source) move(offset, cropFrame({width: source.width, height: source.height, rotation, zoom: next, view: VIEW}));
    };

    async function open(files: FileList | null) {
        const file = files?.[0];
        if (!file) return;
        setMessage(null);
        const problem = sourceProblem(file);
        if (problem) {
            setMessage({kind: 'error', text: t(problem === 'type' ? 'photoTypeError' : 'photoSizeError')});
            return;
        }
        const url = URL.createObjectURL(file);
        const element = new Image();
        element.src = url;
        try {
            await element.decode();
        } catch {
            URL.revokeObjectURL(url);
            setMessage({kind: 'error', text: t('photoReadError')});
            return;
        }
        if (Math.min(element.naturalWidth, element.naturalHeight) < 64) {
            URL.revokeObjectURL(url);
            setMessage({kind: 'error', text: t('photoSmallError')});
            return;
        }
        setZoom(1);
        setRotation(0);
        setOffset({x: 0, y: 0});
        setSource({url, image: element, width: element.naturalWidth, height: element.naturalHeight, name: file.name});
    }

    function cancel() {
        setSource(null);
        if (inputRef.current) inputRef.current.value = '';
    }

    async function save() {
        if (!source) return;
        setBusy('save');
        setMessage(null);
        const result = await saveCustomerAvatarAction(exportCrop(source, rotation, zoom, offset));
        setBusy(null);
        if (!result.ok) {
            setMessage({kind: 'error', text: result.error});
            return;
        }
        setImage(result.image);
        cancel();
        setMessage({kind: 'success', text: t('photoSaved')});
    }

    async function remove() {
        setBusy('remove');
        setMessage(null);
        const result = await removeCustomerAvatarAction();
        setBusy(null);
        if (!result.ok) {
            setMessage({kind: 'error', text: result.error ?? t('photoReadError')});
            return;
        }
        setImage(null);
        setMessage({kind: 'success', text: t('photoRemoved')});
    }

    const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = {x: event.clientX - offset.x, y: event.clientY - offset.y};
    };
    const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
        if (drag.current) move({x: event.clientX - drag.current.x, y: event.clientY - drag.current.y});
    };
    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        const step = event.shiftKey ? 32 : 8;
        const moves: Record<string, [number, number]> = {ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step]};
        if (moves[event.key]) {
            event.preventDefault();
            move({x: offset.x + moves[event.key][0], y: offset.y + moves[event.key][1]});
        } else if (event.key === '+' || event.key === '=') {
            event.preventDefault();
            changeZoom(zoom + 0.1);
        } else if (event.key === '-') {
            event.preventDefault();
            changeZoom(zoom - 0.1);
        }
    };

    const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]).join('').toUpperCase() || '?';
    const fileInput = <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        aria-describedby={hintId}
        onChange={event => void open(event.target.files)}
    />;

    return <Card data-profile-photo>
        <CardHeader>
            <CardTitle>{t('photoTitle')}</CardTitle>
            <CardDescription id={hintId}>{t('photoDescription')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
            {!source && <div className="grid items-center gap-6 sm:grid-cols-[auto_minmax(0,1fr)]">
                <div className="flex flex-col items-center gap-3">
                    <div className="grid size-28 place-items-center overflow-hidden rounded-full border bg-muted text-2xl font-semibold text-muted-foreground">
                        {/* data URL de 320 px */}
                        {image ? <img src={image} alt={t('photoCurrent')} className="size-full object-cover"/> : <span aria-hidden="true">{initials}</span>}
                    </div>
                    {image && <Button type="button" variant="ghost" size="sm" onClick={remove} aria-busy={busy === 'remove' || undefined} disabled={busy !== null && busy !== 'remove'}>
                        {busy === 'remove' ? <Loader2 className="size-4 animate-spin" aria-hidden="true"/> : <Trash2 className="size-4" aria-hidden="true"/>}
                        {t('photoRemove')}
                    </Button>}
                </div>
                <div className="relative">
                    {fileInput}
                    <label
                        htmlFor={inputId}
                        onDragOver={event => { event.preventDefault(); setOver(true); }}
                        onDragLeave={() => setOver(false)}
                        onDrop={event => { event.preventDefault(); setOver(false); void open(event.dataTransfer.files); }}
                        className={cn('flex min-h-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-center transition-colors duration-200 ease-out hover:border-primary/60 hover:bg-accent/40 [:focus-visible+&]:outline-2 [:focus-visible+&]:outline-offset-2 [:focus-visible+&]:outline-ring', over && 'border-primary bg-accent/60')}
                    >
                        <span className="grid size-11 place-items-center rounded-full bg-primary/10 text-primary"><UploadCloud className="size-5" aria-hidden="true"/></span>
                        <span className="font-medium">{image ? t('photoChange') : t('photoChoose')}</span>
                        <span className="text-sm text-muted-foreground">{t('photoDrop')}</span>
                    </label>
                </div>
            </div>}

            {source && frame && <div className="space-y-4" data-photo-cropper>
                <p className="text-sm text-muted-foreground" id={`${inputId}-crop`}>{t('photoCropHint')}</p>
                <div
                    ref={cropRef}
                    tabIndex={0}
                    role="group"
                    aria-roledescription={t('photoCropRole')}
                    aria-label={t('photoCropLabel', {name: source.name})}
                    aria-describedby={`${inputId}-crop`}
                    onPointerDown={onPointerDown}
                    onPointerMove={onPointerMove}
                    onPointerUp={() => { drag.current = null; }}
                    onPointerCancel={() => { drag.current = null; }}
                    onKeyDown={onKeyDown}
                    className="relative mx-auto size-64 cursor-grab touch-none select-none overflow-hidden rounded-xl bg-muted outline-none focus-visible:ring-[3px] focus-visible:ring-ring active:cursor-grabbing"
                >
                    {/* foto local en recorte */}
                    <img
                        src={source.url}
                        alt=""
                        draggable={false}
                        className="pointer-events-none absolute start-1/2 top-1/2 max-w-none"
                        style={{width: source.width, height: source.height, transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) rotate(${rotation}deg) scale(${frame.scale})`}}
                    />
                    {/* Fuera del círculo, la foto se oscurece: así se ve qué queda en la foto de perfil. */}
                    <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-full border-2 border-white/90" style={{boxShadow: '0 0 0 999px rgb(15 23 42 / 0.6)'}}/>
                </div>
                <div className="mx-auto flex max-w-sm items-center gap-2">
                    <Button type="button" variant="ghost" size="icon" aria-label={t('photoZoomOut')} onClick={() => changeZoom(zoom - 0.25)} disabled={zoom <= MIN_ZOOM}><ZoomOut className="size-4" aria-hidden="true"/></Button>
                    <input
                        type="range"
                        min={MIN_ZOOM}
                        max={MAX_ZOOM}
                        step={0.01}
                        value={zoom}
                        aria-label={t('photoZoom')}
                        aria-valuetext={`${Math.round(zoom * 100)} %`}
                        onChange={event => changeZoom(Number(event.target.value))}
                        className="h-11 min-w-0 flex-1 cursor-pointer accent-primary"
                    />
                    <Button type="button" variant="ghost" size="icon" aria-label={t('photoZoomIn')} onClick={() => changeZoom(zoom + 0.25)} disabled={zoom >= MAX_ZOOM}><ZoomIn className="size-4" aria-hidden="true"/></Button>
                    <Button type="button" variant="outline" size="icon" aria-label={t('photoRotate')} onClick={() => {
                        const next = (rotation + 90) % 360;
                        setRotation(next);
                        move(offset, cropFrame({width: source.width, height: source.height, rotation: next, zoom, view: VIEW}));
                    }}><RotateCw className="size-4" aria-hidden="true"/></Button>
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                    <Button type="button" variant="outline" onClick={cancel} disabled={busy === 'save'}>{t('photoCancel')}</Button>
                    <Button type="button" onClick={save} aria-busy={busy === 'save' || undefined}>
                        {busy === 'save' ? <Loader2 className="size-4 animate-spin" aria-hidden="true"/> : <ImagePlus className="size-4" aria-hidden="true"/>}
                        {busy === 'save' ? t('photoSaving') : t('photoSave')}
                    </Button>
                </div>
            </div>}

            <p role={message?.kind === 'error' ? 'alert' : 'status'} className={cn('min-h-5 text-sm', message?.kind === 'error' ? 'text-destructive' : 'text-muted-foreground')}>{message?.text}</p>
        </CardContent>
    </Card>;
}
