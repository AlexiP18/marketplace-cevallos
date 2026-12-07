import { AssetPickerDialog, Button, usePage, VendureImage, type Asset } from '@vendure/dashboard';
import { ChevronLeft, ChevronRight, ImagePlus, Star, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { MAX_PRODUCT_ASSETS } from '../../product-rules';
import { MissingHint, RequiredMark, useMissingProductData } from './product-required';

/**
 * ECOMM-187: «Recursos» de la ficha con un máximo de 4 fotos (el bloque nativo no tiene límite). Cada foto se puede
 * marcar como principal, mover o quitar. Al menos una es obligatoria. El servidor rechaza un producto con más de 4.
 */
export function ProductAssetsBlock() {
    const form = useFormContext();
    const { entity } = usePage() as { entity?: { assets?: Asset[]; featuredAsset?: Asset | null } };
    const [picking, setPicking] = useState(false);
    const [notice, setNotice] = useState('');
    const { missing } = useMissingProductData();
    // Recursos conocidos por id: los del producto y los que se eligen aquí. La lista y el orden salen del formulario,
    // así «Descartar cambios» también restaura las fotos.
    const picked = useRef(new Map<string, Asset>());
    const known = new Map<string, Asset>(picked.current);
    for (const asset of [...(entity?.assets ?? []), ...(entity?.featuredAsset ? [entity.featuredAsset] : [])]) known.set(String(asset.id), asset);
    const ids = ((form.watch('assetIds') as Array<string | number> | undefined) ?? []).map(String);
    const featuredId = form.watch('featuredAssetId') as string | number | undefined;
    const assets = ids.map(id => known.get(id)).filter((asset): asset is Asset => Boolean(asset));
    const featured = featuredId != null ? String(featuredId) : assets[0] ? String(assets[0].id) : undefined;
    const free = MAX_PRODUCT_ASSETS - ids.length;

    const write = (nextIds: string[], nextFeatured: string | undefined) => {
        form.setValue('assetIds', nextIds, { shouldDirty: true, shouldValidate: true });
        form.setValue('featuredAssetId', nextFeatured, { shouldDirty: true, shouldValidate: true });
    };
    const onPicked = (selected: Asset[]) => {
        const fresh = selected.filter(asset => !ids.includes(String(asset.id)));
        const added = fresh.slice(0, Math.max(0, free));
        added.forEach(asset => picked.current.set(String(asset.id), asset));
        const nextIds = [...ids, ...added.map(asset => String(asset.id))];
        write(nextIds, featured && nextIds.includes(featured) ? featured : nextIds[0]);
        setNotice(fresh.length > added.length
            ? `Solo caben ${MAX_PRODUCT_ASSETS} fotos: se ${added.length === 1 ? 'agregó 1' : `agregaron ${added.length}`} de ${fresh.length}. Quita una foto para agregar otra.`
            : '');
    };
    const removeAt = (index: number) => {
        const nextIds = ids.filter((_, item) => item !== index);
        write(nextIds, featured && nextIds.includes(featured) ? featured : nextIds[0]);
        setNotice('');
    };
    const move = (index: number, delta: -1 | 1) => {
        const target = index + delta;
        if (target < 0 || target >= ids.length) return;
        const nextIds = [...ids];
        [nextIds[index], nextIds[target]] = [nextIds[target], nextIds[index]];
        write(nextIds, featured);
    };

    return <div className="space-y-3" data-product-assets>
        <div className="flex items-baseline justify-between gap-2 text-sm">
            <span>Fotos del calzado<RequiredMark /></span>
            <span className="text-xs text-muted-foreground" aria-live="polite">{ids.length} de {MAX_PRODUCT_ASSETS}</span>
        </div>
        <p className="text-xs text-muted-foreground">Hasta {MAX_PRODUCT_ASSETS} fotos. La principal se ve en la tienda y en las etiquetas.</p>
        {/* ECOMM-198: en la columna principal caben las 4 fotos en una fila. */}
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {assets.map((asset, index) => {
                const isFeatured = String(asset.id) === featured;
                return <li key={asset.id} className={`relative overflow-hidden rounded-md border ${isFeatured ? 'border-primary ring-1 ring-primary' : ''}`}>
                    <VendureImage asset={asset} preset="thumb" className="aspect-square w-full bg-muted object-cover" alt={asset.name ?? `Foto ${index + 1}`} />
                    {isFeatured && <span className="absolute left-1 top-1 inline-flex items-center gap-1 rounded bg-background/90 px-1.5 py-0.5 text-xs font-medium"><Star className="size-3 fill-current text-amber-500" aria-hidden="true" />Principal</span>}
                    <div className="flex items-center justify-between border-t bg-background">
                        <div className="flex">
                            <Button type="button" variant="ghost" size="sm" className="size-8 p-0" disabled={index === 0} onClick={() => move(index, -1)}><ChevronLeft className="size-4" aria-hidden="true" /><span className="sr-only">Mover la foto {index + 1} antes</span></Button>
                            <Button type="button" variant="ghost" size="sm" className="size-8 p-0" disabled={index === assets.length - 1} onClick={() => move(index, 1)}><ChevronRight className="size-4" aria-hidden="true" /><span className="sr-only">Mover la foto {index + 1} después</span></Button>
                        </div>
                        <div className="flex">
                            {!isFeatured && <Button type="button" variant="ghost" size="sm" className="size-8 p-0" onClick={() => write(ids, String(asset.id))}><Star className="size-4" aria-hidden="true" /><span className="sr-only">Usar la foto {index + 1} como principal</span></Button>}
                            <Button type="button" variant="ghost" size="sm" className="size-8 p-0 text-destructive hover:text-destructive" onClick={() => removeAt(index)}><Trash2 className="size-4" aria-hidden="true" /><span className="sr-only">Quitar la foto {index + 1}</span></Button>
                        </div>
                    </div>
                </li>;
            })}
            {free > 0 && <li>
                <button type="button" onClick={() => setPicking(true)}
                    className={`flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-md border border-dashed text-sm text-muted-foreground hover:border-primary hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${missing.has('fotos') ? 'border-destructive' : ''}`}>
                    <ImagePlus className="size-6" aria-hidden="true" />
                    {ids.length ? 'Agregar foto' : 'Agregar fotos'}
                    <span className="text-xs">Quedan {free}</span>
                </button>
            </li>}
        </ul>
        {free <= 0 && <p className="text-xs text-muted-foreground">Llegaste al máximo de {MAX_PRODUCT_ASSETS} fotos. Quita una para agregar otra.</p>}
        <MissingHint show={missing.has('fotos')}>Agrega al menos una foto del calzado.</MissingHint>
        {notice && <p role="status" className="text-xs text-destructive">{notice}</p>}
        {picking && <AssetPickerDialog open multiSelect title={`Elegir fotos (quedan ${free})`} onClose={() => setPicking(false)} onSelect={onPicked} />}
    </div>;
}
