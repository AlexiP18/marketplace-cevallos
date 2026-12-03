import { api, Button, useQuery } from '@vendure/dashboard';
import { Link, useParams } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { useState, type Dispatch, type SetStateAction } from 'react';
import { useActionToast } from '../../../shared/dashboard/action-toast';
import { ConfirmDialog } from '../../../shared/dashboard/confirm-dialog';
import { StockCell } from './variant-matrix-table';
import {
    colorLabel,
    colorOptionName,
    deleteFootwearVariantsDocument,
    fetchVariants,
    optionOf,
    stockSplit,
    stockTitle,
    useShelfLocations,
    variantRowKey,
    type PendingVariant,
    type Variant,
} from './variant-matrix-model';

export function EditableFootwearVariantMatrix({ pendingVariants, setPendingVariants, creatingVariants, onSavePending }: {
    pendingVariants: PendingVariant[];
    setPendingVariants: Dispatch<SetStateAction<PendingVariant[]>>;
    creatingVariants: boolean;
    onSavePending: () => Promise<void>;
    saveMessage: string;
}) {
    const { id: productId } = useParams({ strict: false });
    const queryClient = useQueryClient();
    const shelves = useShelfLocations();
    const { data, isLoading, error, refetch } = useQuery({
        queryKey: ['footwear-variant-matrix', productId],
        queryFn: () => fetchVariants(productId),
    });
    const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
    const [saving] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [message, setMessage] = useState('');
    const [failure, setFailure] = useState('');
    useActionToast(message, setMessage, 'success');
    useActionToast(failure, setFailure, 'error');

    if (isLoading) return <p className="py-6 text-sm text-muted-foreground">Cargando variantes…</p>;
    if (error) return <p className="py-6 text-sm text-destructive">No se pudieron cargar las variantes: {error instanceof Error ? error.message : 'Error desconocido.'}</p>;
    if (!data?.length && !pendingVariants.length) return <p className="py-6 text-sm text-muted-foreground">Este producto aún no tiene variantes.</p>;

    const sizes = [...new Set([...(data ?? []).map(variant => optionOf(variant, 'size')?.name ?? 'Única'), ...pendingVariants.map(variant => variant.size)])]
        .sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
    const grouped = new Map<string, { variants: Variant[]; pending: PendingVariant[] }>();
    for (const variant of data ?? []) {
        const key = variantRowKey(variant);
        const row = grouped.get(key) ?? { variants: [], pending: [] };
        row.variants.push(variant);
        grouped.set(key, row);
    }
    for (const variant of pendingVariants) {
        const key = [productId, variant.colorOptionId, variant.optionIds[1], variant.optionIds[2]].join(':');
        const row = grouped.get(key) ?? { variants: [], pending: [] };
        row.pending.push(variant);
        grouped.set(key, row);
    }
    const rows = [...grouped.entries()]
        .map(([key, row]) => ({ key, ...row }))
        .sort((a, b) => {
            const aColor = a.variants[0] ? colorLabel(a.variants[0]) : colorOptionName(a.pending[0].colors);
            const bColor = b.variants[0] ? colorLabel(b.variants[0]) : colorOptionName(b.pending[0].colors);
            return aColor.localeCompare(bColor, 'es');
        });

    const selected = rows.filter(row => selectedRows.has(row.key) && row.variants.length);
    const ids = selected.flatMap(row => row.variants.map(variant => variant.id));

    async function removeSelected() {
        if (!ids.length) return;
        setDeleting(true);
        setMessage('');
        setFailure('');
        try {
            const response = await api.mutate(deleteFootwearVariantsDocument, { ids });
            const failed = response.deleteProductVariants.filter(result => result.result !== 'DELETED');
            if (failed.length) {
                throw new Error(failed.map(result => result.message).filter(Boolean).join(' ') || 'No se pudieron eliminar las variantes seleccionadas.');
            }
            setConfirmDelete(false);
            setSelectedRows(new Set());
            await refetch();
            await queryClient.invalidateQueries({ queryKey: ['footwear-inventory-matrix'] });
            setMessage('Variantes eliminadas.');
        } catch (deleteError) {
            setFailure(deleteError instanceof Error ? deleteError.message : 'No se pudieron eliminar las variantes.');
        } finally {
            setDeleting(false);
        }
    }

    function toggleRow(key: string, checked: boolean) {
        setSelectedRows(current => {
            const next = new Set(current);
            if (checked) next.add(key);
            else next.delete(key);
            return next;
        });
    }

    return <section className="space-y-4">
        <p className="text-sm text-muted-foreground">El código proviene del producto. Las celdas pendientes se guardan con “Guardar variantes”; los cambios en variantes existentes, con “Guardar cambios”.</p>
        <div className="overflow-x-auto rounded-md border">
            <table className="w-full min-w-[720px] border-collapse text-sm">
                <caption className="sr-only">Matriz editable de variantes de calzado por talla</caption>
                <thead className="bg-muted/30">
                    <tr className="border-b text-left">
                        <th scope="col" className="w-12 px-3 py-3 font-medium">Eliminar</th>
                        <th scope="col" className="min-w-32 px-3 py-3 font-medium">Código</th>
                        <th scope="col" className="min-w-40 px-3 py-3 font-medium">Color(es)</th>
                        <th scope="col" className="min-w-28 px-3 py-3 font-medium">Capellada</th>
                        <th scope="col" className="min-w-24 px-3 py-3 font-medium">Suela</th>
                        {sizes.map(size => <th scope="col" key={size} className="min-w-20 px-3 py-3 text-center font-medium">{size}</th>)}
                    </tr>
                </thead>
                <tbody>
                    {rows.map(row => {
                        const first = row.variants[0];
                        const pendingFirst = row.pending[0];
                        const color = first ? colorLabel(first) : colorOptionName(pendingFirst.colors);
                        const upper = first ? optionOf(first, 'capellada')?.name : pendingFirst.upper;
                        const sole = first ? optionOf(first, 'suela')?.name : pendingFirst.sole;
                        const code = first?.product.customFields?.codigo || first?.customFields?.codigo || pendingFirst?.code || '-';
                        return <tr key={row.key} className="border-b last:border-b-0">
                            <td className="px-3 py-3 text-center">{first && <input type="checkbox" checked={selectedRows.has(row.key)} onChange={event => toggleRow(row.key, event.target.checked)} disabled={saving || deleting || creatingVariants} aria-label={`Seleccionar ${color}, ${upper ?? 'sin capellada'}, ${sole ?? 'sin suela'} para eliminar`} />}</td>
                            <td className="px-3 py-3 font-mono text-xs">{code}</td>
                            <th scope="row" className="px-3 py-3 text-left font-normal">{color}</th>
                            <td className="px-3 py-3">{upper ?? '-'}</td>
                            <td className="px-3 py-3">{sole ?? '-'}</td>
                            {sizes.map(size => {
                                const variant = row.variants.find(item => (optionOf(item, 'size')?.name ?? 'Única') === size);
                                const pending = row.pending.find(item => item.size === size);
                                if (pending) return <td key={size} className="p-2">
                                    <span className="block py-2 text-center text-sm">0</span>
                                    <button type="button" onClick={() => setPendingVariants(current => current.filter(item => item.id !== pending.id))} disabled={saving || deleting || creatingVariants} className="mt-1 block w-full text-center text-xs text-destructive hover:underline">Quitar</button>
                                </td>;
                                if (!variant) return <td key={size} className="px-2 py-2 text-center text-muted-foreground">-</td>;
                                const split = stockSplit(variant.stockLevels, shelves);
                                return <td key={size} className="p-2">
                                    <span className="block py-2 text-center text-sm" title={stockTitle(variant.sku, split)} aria-label={`Stock de ${color}, ${upper ?? 'sin capellada'}, ${sole ?? 'sin suela'}, talla ${size}: ${split.sellable} en percha${split.unlocated ? `, ${split.unlocated} sin ubicar` : ''}`}><StockCell split={split} /></span>
                                </td>;
                            })}
                        </tr>;
                    })}
                </tbody>
            </table>
        </div>
        <div className="flex items-center gap-3">
            {pendingVariants.length > 0 && <Button type="button" disabled={saving || deleting || creatingVariants} onClick={() => void onSavePending()}>{creatingVariants ? 'Guardando…' : `Guardar variantes (${pendingVariants.length})`}</Button>}
            <Link to="/warehouse/receipts" className="text-sm underline">Gestionar stock por percha</Link>
            <Button type="button" variant="destructive" disabled={!selectedRows.size || saving || deleting || creatingVariants} onClick={() => setConfirmDelete(true)}>{deleting ? 'Eliminando…' : `Eliminar seleccionadas (${selectedRows.size})`}</Button>
        </div>
        <ConfirmDialog
            open={confirmDelete}
            onOpenChange={setConfirmDelete}
            title={ids.length === 1 ? 'Eliminar 1 variante' : `Eliminar ${ids.length} variantes`}
            description={`Eliminarás ${ids.length === 1 ? '1 variante' : `${ids.length} variantes`} de ${selected.length === 1 ? '1 fila' : `${selected.length} filas`}, con todas sus tallas. Esta acción no se puede deshacer.`}
            confirmLabel={deleting ? 'Eliminando…' : 'Eliminar'}
            variant="destructive"
            busy={deleting}
            onConfirm={removeSelected}
        />
    </section>;
}
