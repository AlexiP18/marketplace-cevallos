import { api, Button, useQuery } from '@vendure/dashboard';
import { useParams } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { useActionToast } from '../../../shared/dashboard/action-toast';
import { useWorkshopVocabulary } from './workshop-vocabulary';
import {
    addColorGroupDocument,
    colorOptionCode,
    colorOptionName,
    colorOptionsDocument,
    colorsFromCombination,
    createColorGroupDocument,
    createColorOptionDocument,
    deleteColorOptionDocument,
    isAllowedSize,
    optionGroupMatches,
    rangeForSize,
    sizesFromRanges,
    validatedColors,
    type Color,
    type PendingVariant,
    type VariantOptionKind,
} from './variant-matrix-model';

export function CreateFootwearVariant({ pendingVariants, setPendingVariants, saving }: {
    pendingVariants: PendingVariant[];
    setPendingVariants: Dispatch<SetStateAction<PendingVariant[]>>;
    saving: boolean;
}) {
    const { id: productId } = useParams({ strict: false });
    const queryClient = useQueryClient();
    const { data, refetch } = useQuery({
        queryKey: ['footwear-color-options', productId],
        queryFn: () => api.query(colorOptionsDocument, { id: productId }),
    });
    const product = data?.product;
    const { vocabulary } = useWorkshopVocabulary();
    const ranges = vocabulary.ranges;
    const groupFor = (kind: VariantOptionKind) => product?.optionGroups.find(group => optionGroupMatches(group.code, kind));
    const colorGroup = groupFor('color');
    const otherGroups = (['size', 'capellada', 'suela'] as VariantOptionKind[]).flatMap(kind => {
        const group = groupFor(kind);
        return group ? [group] : [];
    });
    const selectedRanges = product?.customFields?.rangoTallas ?? [];
    const optionsForGroup = (group: typeof otherGroups[number]) => {
        const isSizeGroup = optionGroupMatches(group.code, 'size');
        if (isSizeGroup) return group.options.filter(option => isAllowedSize(option.name, selectedRanges, ranges) && selectedRanges.length > 0)
            .sort((a, b) => Number(a.name.replace(',', '.')) - Number(b.name.replace(',', '.')));
        const selected = optionGroupMatches(group.code, 'capellada') ? product?.customFields?.capellada : product?.customFields?.suela;
        return group.options.filter(option => selected?.some(value => value.toLowerCase() === option.name.toLowerCase() || value.toLowerCase() === option.code.toLowerCase()));
    };
    const [selectedCombination, setSelectedCombination] = useState('');
    const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
    const [configuringOptions, setConfiguringOptions] = useState(false);
    const [syncError, setSyncError] = useState('');
    const [message, setMessage] = useState('');
    const [failure, setFailure] = useState('');
    useActionToast(message, setMessage, 'success');
    useActionToast(failure, setFailure, 'error');
    const lastSyncAttempt = useRef('');

    const optionSetups = product ? [
        {
            kind: 'size' as const, code: `calzado-talla-${productId}`, name: 'Rango de talla',
            options: sizesFromRanges(product.customFields?.rangoTallas ?? [], ranges).map(size => ({ code: `talla-${size}`, name: size })),
        },
        {
            kind: 'color' as const, code: `calzado-color-${productId}`, name: 'Color',
            options: (product.customFields?.combinacionesColores ?? []).map(colorsFromCombination).filter(colors => colors[0]?.nombre).map(colors => ({ code: colorOptionCode(colors), name: colorOptionName(colors) })),
        },
        {
            kind: 'capellada' as const, code: `calzado-capellada-${productId}`, name: 'Capellada',
            options: (product.customFields?.capellada ?? []).map(name => ({ code: name.toLowerCase(), name })),
        },
        {
            kind: 'suela' as const, code: `calzado-suela-${productId}`, name: 'Suela',
            options: (product.customFields?.suela ?? []).map(name => ({ code: name.toLowerCase(), name })),
        },
    ] : [];

    const missingConfiguration = optionSetups.filter(setup => !setup.options.length);
    const usedOptionIds = new Set(product?.variants.flatMap(variant => variant.options.map(option => option.id)) ?? []);
    const needsSync = !missingConfiguration.length && optionSetups.some(setup => {
        const group = groupFor(setup.kind);
        if (!group) return true;
        const desiredCodes = new Set(setup.options.map(option => option.code));
        return setup.options.some(option => !group.options.some(existing => existing.code === option.code)) ||
            group.code === setup.code && group.options.some(option => !desiredCodes.has(option.code) && !usedOptionIds.has(option.id));
    });
    const syncKey = JSON.stringify({ productId, setups: optionSetups, groups: product?.optionGroups, used: [...usedOptionIds] });

    useEffect(() => {
        if (!product || !needsSync || lastSyncAttempt.current === syncKey) return;
        lastSyncAttempt.current = syncKey;
        void prepareVariantOptions();
    }, [syncKey, needsSync]);

    async function prepareVariantOptions() {
        if (!product) return;
        setConfiguringOptions(true);
        setSyncError('');
        try {
            for (const setup of optionSetups) {
                const group = groupFor(setup.kind);
                if (!group) {
                    const created = await api.mutate(createColorGroupDocument, {
                        input: {
                            code: setup.code,
                            translations: [{ languageCode: 'en', name: setup.name }, { languageCode: 'es', name: setup.name }],
                            options: setup.options.map(option => ({
                                code: option.code,
                                translations: [{ languageCode: 'en', name: option.name }, { languageCode: 'es', name: option.name }],
                            })),
                        },
                    }) as { createProductOptionGroup: { id: string } };
                    await api.mutate(addColorGroupDocument, { productId, optionGroupId: created.createProductOptionGroup.id });
                    continue;
                }
                const existingCodes = new Set(group.options.map(option => option.code));
                for (const option of setup.options.filter(option => !existingCodes.has(option.code))) {
                    await api.mutate(createColorOptionDocument, {
                        input: {
                            productOptionGroupId: group.id,
                            code: option.code,
                            translations: [{ languageCode: 'en', name: option.name }, { languageCode: 'es', name: option.name }],
                        },
                    });
                }
                if (group.code === setup.code) {
                    const desiredCodes = new Set(setup.options.map(option => option.code));
                    for (const option of group.options.filter(option => !desiredCodes.has(option.code) && !usedOptionIds.has(option.id))) {
                        const deleted = await api.mutate(deleteColorOptionDocument, { id: option.id });
                        if (deleted.deleteProductOption.result !== 'DELETED') {
                            throw new Error(deleted.deleteProductOption.message || `No se pudo retirar la opción ${option.name}.`);
                        }
                    }
                }
            }
            setSelectedOptions({});
            await refetch();
            await queryClient.invalidateQueries({ queryKey: ['productOptionGroups', productId] });
        } catch (error) {
            setSyncError(error instanceof Error ? error.message : 'No se pudieron sincronizar las opciones de variante.');
        } finally {
            setConfiguringOptions(false);
        }
    }

    function addVariant() {
        if (!product) return;
        setMessage('');
        setFailure('');
        if (otherGroups.length !== 3 || !colorGroup) {
            setFailure('No están disponibles las opciones de talla, color, capellada y suela.');
            return;
        }
        const combination = selectedCombination === '' ? undefined : product.customFields?.combinacionesColores?.[Number(selectedCombination)];
        if (!combination) {
            setFailure('Selecciona una combinación de color del producto.');
            return;
        }
        let selectedColors: Color[];
        try { selectedColors = validatedColors(colorsFromCombination(combination)); } catch (error) {
            setFailure(error instanceof Error ? error.message : 'Colores inválidos.');
            return;
        }
        const optionIds = otherGroups.map(group => {
            const options = optionsForGroup(group);
            return selectedOptions[group.id] || (options.length === 1 ? options[0].id : '');
        });
        const otherNames = otherGroups.map((group, index) => optionsForGroup(group).find(option => option.id === optionIds[index])?.name).filter(Boolean);
        if (optionIds.some(id => !id)) {
            setFailure('Selecciona las demás opciones permitidas.');
            return;
        }
        if (otherGroups.some((group, index) => !optionsForGroup(group).some(option => option.id === optionIds[index]))) {
            setFailure('Selecciona una talla, capellada y suela configuradas para este producto.');
            return;
        }
        const selectedName = (kind: VariantOptionKind) => {
            const index = otherGroups.findIndex(group => optionGroupMatches(group.code, kind));
            return index < 0 ? undefined : optionsForGroup(otherGroups[index]).find(option => option.id === optionIds[index])?.name;
        };
        const sizeName = selectedName('size');
        const range = sizeName ? rangeForSize(sizeName, ranges.filter(item => selectedRanges.includes(item.value))) : undefined;
        const upper = selectedName('capellada');
        const sole = selectedName('suela');
        const basePrice = product.customFields?.precioBase ?? 0;
        const rangeAdjustment = product.customFields?.ajustesRangoTalla?.find(item => item.rangoTalla === range)?.ajuste ?? 0;
        const upperAdjustment = product.customFields?.ajustesCapellada?.find(item => item.capellada === upper)?.ajuste ?? 0;
        const soleAdjustment = product.customFields?.ajustesSuela?.find(item => item.suela === sole)?.ajuste ?? 0;
        const extras = product.customFields?.extrasPrecio?.reduce((total, item) => total + (item.ajuste ?? 0), 0) ?? 0;
        const calculatedPrice = Math.round((basePrice + rangeAdjustment + upperAdjustment + soleAdjustment + extras) * (1 + (product.customFields?.margenGanancia ?? 0) / 10000));
        if (calculatedPrice < 0) {
            setFailure('Las reglas de precio generan un valor negativo. Corrige los ajustes del producto.');
            return;
        }
        const variantSku = ''; // The backend assigns the final SKU when these rows are saved.
        const optionName = colorOptionName(selectedColors);
        const existing = colorGroup?.options.find(option => option.code === colorOptionCode(selectedColors));
        if (!existing) {
            setFailure('La combinación de color todavía no está disponible para este producto.');
            return;
        }
        const allOptionIds = [existing.id, ...optionIds].sort();
        if (product.variants.some(variant => {
            const ids = variant.options.map(option => option.id);
            return ids.length === allOptionIds.length && allOptionIds.every(id => ids.includes(id));
        }) || pendingVariants.some(variant => variant.colorOptionId === existing.id && variant.optionIds.length === optionIds.length && [...variant.optionIds, variant.colorOptionId].sort().every((id, index) => id === allOptionIds[index]))) {
            setFailure('Ya existe una variante con esta combinación y las mismas opciones.');
            return;
        }
        setPendingVariants(current => [...current, {
            id: `${existing.id}:${optionIds.join(':')}`,
            code: product.customFields?.codigo ?? '',
            colors: selectedColors,
            colorOptionId: existing.id,
            optionIds,
            size: sizeName ?? '-',
            upper: upper ?? '-',
            sole: sole ?? '-',
            price: calculatedPrice,
            sku: variantSku,
            name: `${product.name} ${optionName} ${otherNames.join(' ')}`.trim(),
        }]);
        setSelectedCombination('');
        setSelectedOptions({});
        setMessage('Variante agregada a la tabla. Guarda las variantes cuando termines.');
    }

    if (!product) return <p className="text-sm text-muted-foreground">Cargando producto…</p>;
    if (missingConfiguration.length) return <p className="text-sm text-muted-foreground">Configura {missingConfiguration.map(setup => setup.name.toLowerCase()).join(', ')} en el producto para crear variantes.</p>;
    if (needsSync || configuringOptions) return <div role="status" className="space-y-2 text-sm">
        <p>{syncError || 'Preparando automáticamente las opciones del producto…'}</p>
        {syncError && <Button type="button" variant="outline" onClick={() => { lastSyncAttempt.current = ''; void prepareVariantOptions(); }}>Reintentar</Button>}
    </div>;
    const combinations = product.customFields?.combinacionesColores ?? [];
    if (!combinations.length) return <p className="text-sm text-muted-foreground">Configura al menos una combinación de color en el producto antes de crear variantes.</p>;
    return <div className="space-y-4">
        <p className="text-sm text-muted-foreground">Las combinaciones se administran en el producto. Selecciona una para esta variante.</p>
        <label className="block text-sm">Combinación de color *
            <select value={selectedCombination} onChange={event => setSelectedCombination(event.target.value)} className="mt-1 h-9 w-full max-w-md rounded-md border bg-background px-3">
                <option value="">Seleccionar…</option>
                {combinations.map((combination, index) => <option key={index} value={index}>{[combination.primarioNombre, combination.secundarioNombre, combination.terciarioNombre].filter(Boolean).join(' / ')}</option>)}
            </select>
        </label>
        <p className="text-sm text-muted-foreground">Código heredado: <span className="font-mono">{product.customFields?.codigo || 'Sin código de producto'}</span>. El SKU y el código de barras se generan automáticamente.</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {otherGroups.map(group => {
                const options = optionsForGroup(group);
                return <label key={group.id} className="text-sm">{optionGroupMatches(group.code, 'size') ? 'Talla' : group.name} *
                    <select value={selectedOptions[group.id] || (options.length === 1 ? options[0].id : '')} onChange={event => setSelectedOptions(current => ({ ...current, [group.id]: event.target.value }))} className="mt-1 h-9 w-full rounded-md border bg-background px-3" disabled={!options.length}>
                        {options.length !== 1 && <option value="">{options.length ? 'Seleccionar…' : 'Sin opciones disponibles'}</option>}
                        {options.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
                    </select>
                </label>;
            })}
        </div>
        <Button type="button" disabled={saving} onClick={addVariant}>Agregar a la tabla</Button>
    </div>;
}
