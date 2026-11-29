import { api, Button, useQuery } from '@vendure/dashboard';
import { Link, useParams } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useActionToast } from '../../../shared/dashboard/action-toast';
import { CreateFootwearVariant } from './create-footwear-variant';
import { EditableFootwearVariantMatrix } from './editable-variant-matrix';
import { createFootwearVariantDocument, fetchVariants, type PendingVariant } from './variant-matrix-model';
import { VariantMatrixTable } from './variant-matrix-table';

export function ProductVariantMatrix({ productId, showManageButton = true }: { productId: string; showManageButton?: boolean }) {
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
            {showManageButton && <Button render={<Link to="./variants" />} variant="outline" type="button">Administrar variantes</Button>}
        </div>
    );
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
