import { api, Button, usePage, useQuery } from '@vendure/dashboard';
import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { Layers } from 'lucide-react';
import { routeParams } from '../../../shared/dashboard/routes';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useActionToast } from '../../../shared/dashboard/action-toast';
import { CreateFootwearVariant } from './create-footwear-variant';
import { EditableFootwearVariantMatrix } from './editable-variant-matrix';
import { createFootwearVariantDocument, fetchVariants, type PendingVariant } from './variant-matrix-model';
import { VariantMatrixTable } from './variant-matrix-table';

/**
 * ECOMM-185: al guardar el producto (nombre, colores, tallas, suelas…) la página recibe el producto actualizado; los
 * bloques de variantes vuelven a leer sus datos para mostrar y generar las variantes con las propiedades nuevas.
 */
export function useRefreshAfterProductSave(productId: string | undefined) {
    const client = useQueryClient();
    let entity: { id?: string | number; updatedAt?: string } | undefined;
    try { entity = usePage().entity; } catch { entity = undefined; }
    const stamp = productId && entity && String(entity.id) === String(productId) ? String(entity.updatedAt ?? '') : '';
    const seen = useRef(stamp);
    useEffect(() => {
        if (!stamp || stamp === seen.current) return;
        seen.current = stamp;
        for (const key of [['footwear-color-options', productId], ['footwear-variant-matrix', productId], ['productOptionGroups', productId], ['footwear-inventory-matrix']]) {
            void client.invalidateQueries({ queryKey: key });
        }
    }, [stamp, productId, client]);
}

export function ProductVariantMatrix({ productId, showManageButton = true }: { productId: string; showManageButton?: boolean }) {
    useRefreshAfterProductSave(productId);
    const { data, isLoading, error } = useQuery({
        queryKey: ['footwear-variant-matrix', productId],
        queryFn: () => fetchVariants(productId),
    });

    if (isLoading) return <p className="py-6 text-sm text-muted-foreground">Cargando variantes…</p>;
    if (error) return <p className="py-6 text-sm text-destructive">No se pudieron cargar las variantes: {error instanceof Error ? error.message : 'Error desconocido.'}</p>;
    return (
        <div className="space-y-4">
            {!data?.length ? <p className="py-6 text-sm text-muted-foreground">Este producto aún no tiene variantes.</p> : <>
                <p className="text-sm text-muted-foreground">Stock físico por color y talla. Selecciona una cantidad para editar la variante.</p>
                <VariantMatrixTable variants={data} />
            </>}
            {showManageButton && <Button render={<Link to="./variants" />} variant="outline" type="button"><Layers className="size-4" aria-hidden="true" />Gestionar variantes</Button>}
        </div>
    );
}

/** Marca de «acabo de crear este producto», para abrir «Gestionar variantes» al llegar a su ficha (ECOMM-187). */
export const NEW_PRODUCT_FLAG = 'calzarte:producto-nuevo';
const NEW_PRODUCT_WINDOW_MS = 2 * 60_000;

/**
 * ECOMM-187: el bloque «Variantes de producto» de un producto sin variantes ya no las crea dentro de la ficha: lleva a
 * «Gestionar variantes». Justo después de crear el producto, abre esa página directamente.
 */
export function ProductVariantsShortcut() {
    const { entity } = usePage() as { entity?: { id: string | number; createdAt?: string } };
    const navigate = useNavigate();
    const id = entity?.id != null ? String(entity.id) : '';
    useEffect(() => {
        if (!id) return;
        let flag: string | null = null;
        try { flag = sessionStorage.getItem(NEW_PRODUCT_FLAG); } catch { flag = null; }
        const fresh = (stamp: number) => Number.isFinite(stamp) && Date.now() - stamp < NEW_PRODUCT_WINDOW_MS;
        if (!flag || !fresh(Number(flag)) || !fresh(new Date(entity?.createdAt ?? 0).getTime())) return;
        try { sessionStorage.removeItem(NEW_PRODUCT_FLAG); } catch { /* sin almacenamiento */ }
        void navigate({ to: '/products/$id/variants', params: routeParams({ id }) });
    }, [id]);
    return <div className="flex flex-col items-start gap-3 rounded-md border border-dashed p-4" data-product-variants-shortcut>
        <p className="text-sm">Este producto aún no tiene variantes. Créalas en «Gestionar variantes» con los colores, rangos de talla, capelladas y suelas de esta ficha.</p>
        <p className="text-xs text-muted-foreground">Si cambiaste algo en la ficha, guárdalo antes de ir.</p>
        <Button render={<Link to="./variants" />} type="button"><Layers className="size-4" aria-hidden="true" />Gestionar variantes</Button>
    </div>;
}

export function ProductVariantsCatalogMatrix() {
    const { data, isLoading, error } = useQuery({
        queryKey: ['footwear-inventory-matrix'],
        queryFn: () => fetchVariants(),
    });

    if (isLoading) return <p className="py-6 text-sm text-muted-foreground">Cargando variantes…</p>;
    if (error) return <p className="py-6 text-sm text-destructive">No se pudieron cargar las variantes: {error instanceof Error ? error.message : 'Error desconocido.'}</p>;
    if (!data?.length) return <p className="py-6 text-sm text-muted-foreground">Aún no hay variantes.</p>;

    return <VariantMatrixTable variants={data} showProduct />;
}

export function ManageFootwearVariants() {
    const { id: productId } = useParams({ strict: false });
    const queryClient = useQueryClient();
    useRefreshAfterProductSave(productId);
    const [pendingVariants, setPendingVariants] = useState<PendingVariant[]>([]);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState('');
    const [failure, setFailure] = useState('');
    useActionToast(message, setMessage, 'success');
    useActionToast(failure, setFailure, 'error');

    async function savePendingVariants() {
        if (!pendingVariants.length) return;
        setSaving(true);
        setMessage('');
        setFailure('');
        try {
            await api.mutate(createFootwearVariantDocument, {
                input: pendingVariants.map(variant => ({
                    productId,
                    sku: variant.sku,
                    price: variant.price,
                    stockOnHand: 0,
                    optionIds: [variant.colorOptionId, ...variant.optionIds],
                    customFields: { colores: variant.colors },
                    translations: [{ languageCode: 'en', name: variant.name }, { languageCode: 'es', name: variant.name }],
                })),
            });
            setPendingVariants([]);
            await queryClient.invalidateQueries({ queryKey: ['footwear-color-options', productId] });
            await queryClient.invalidateQueries({ queryKey: ['DetailPage', 'product', productId] });
            await queryClient.invalidateQueries({ queryKey: ['productOptionGroups', productId] });
            await queryClient.invalidateQueries({ queryKey: ['footwear-variant-matrix'] });
            await queryClient.invalidateQueries({ queryKey: ['footwear-inventory-matrix'] });
            setMessage('Variantes guardadas.');
        } catch (error) {
            setFailure(error instanceof Error ? error.message : 'No se pudieron guardar las variantes.');
        } finally {
            setSaving(false);
        }
    }

    return <div className="space-y-6">
        <CreateFootwearVariant pendingVariants={pendingVariants} setPendingVariants={setPendingVariants} saving={saving} />
        <EditableFootwearVariantMatrix pendingVariants={pendingVariants} setPendingVariants={setPendingVariants} creatingVariants={saving} onSavePending={savePendingVariants} saveMessage={message} />
    </div>;
}
