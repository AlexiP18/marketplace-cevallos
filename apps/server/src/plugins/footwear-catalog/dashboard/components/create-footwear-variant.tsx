import { api, useQuery } from '@vendure/dashboard';
import { useParams } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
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
    useVariantGrid,
    type VariantOptionKind,
} from './variant-matrix-model';

/**
 * ECOMM-198: opciones de variante del producto (talla, color, capellada y suela) listas para la tabla de combinaciones.
 * Crea o retira solas las opciones según la ficha (antes lo hacía el formulario de una variante a la vez).
 */
export function useFootwearVariantOptions() {
    const { id: productId } = useParams({ strict: false });
    const queryClient = useQueryClient();
    const { data, refetch } = useQuery({
        queryKey: ['footwear-color-options', productId],
        queryFn: () => api.query(colorOptionsDocument, { id: productId }),
    });
    const product = data?.product;
    // ECOMM-212: las opciones en uso salen de la consulta ligera de variantes; sin ella no se retira ninguna opción.
    const { data: variants, error: variantsError } = useVariantGrid(productId);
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
    const [configuringOptions, setConfiguringOptions] = useState(false);
    const [syncError, setSyncError] = useState('');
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
    const usedOptionIds = new Set(variants?.flatMap(variant => variant.optionIds) ?? []);
    const needsSync = !missingConfiguration.length && optionSetups.some(setup => {
        const group = groupFor(setup.kind);
        if (!group) return true;
        const desiredCodes = new Set(setup.options.map(option => option.code));
        return setup.options.some(option => !group.options.some(existing => existing.code === option.code)) ||
            group.code === setup.code && group.options.some(option => !desiredCodes.has(option.code) && !usedOptionIds.has(option.id));
    });
    const syncKey = JSON.stringify({ productId, setups: optionSetups, groups: product?.optionGroups, used: [...usedOptionIds] });

    useEffect(() => {
        if (!product || !variants || !needsSync || lastSyncAttempt.current === syncKey) return;
        lastSyncAttempt.current = syncKey;
        void prepareVariantOptions();
    }, [syncKey, needsSync, Boolean(variants)]);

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
            await refetch();
            await queryClient.invalidateQueries({ queryKey: ['productOptionGroups', productId] });
        } catch (error) {
            setSyncError(error instanceof Error ? error.message : 'No se pudieron sincronizar las opciones de variante.');
        } finally {
            setConfiguringOptions(false);
        }
    }

    const combinations = product?.customFields?.combinacionesColores ?? [];
    const colorsByCode = new Map(combinations.map(colorsFromCombination).filter(colors => colors[0]?.nombre).map(colors => [colorOptionCode(colors), colors] as const));
    // ECOMM-203: rangos de talla de cada combinación (solo los que siguen en la ficha; vacío: todos los del producto).
    const rangesByCode = new Map(combinations.flatMap(combination => {
        const colors = colorsFromCombination(combination);
        return colors[0]?.nombre ? [[colorOptionCode(colors), (combination.rangosTalla ?? []).filter(range => selectedRanges.includes(range))] as const] : [];
    }));
    const productRanges = ranges.filter(item => selectedRanges.includes(item.value));
    const sizeGroup = groupFor('size');
    const upperGroup = groupFor('capellada');
    const soleGroup = groupFor('suela');
    const colors = (colorGroup?.options ?? []).filter(option => colorsByCode.has(option.code))
        .map(option => ({ id: option.id, name: option.name, colors: colorsByCode.get(option.code)!, ranges: rangesByCode.get(option.code) ?? [] }));
    const status: 'loading' | 'missing' | 'syncing' | 'error' | 'ready' = !product || (!variants && !variantsError) ? 'loading'
        : missingConfiguration.length ? 'missing'
        : syncError ? 'error'
        : needsSync || configuringOptions ? 'syncing'
        : 'ready';
    return {
        product,
        status,
        syncError,
        missing: missingConfiguration.map(setup => setup.name.toLowerCase()),
        retry: () => { lastSyncAttempt.current = ''; void prepareVariantOptions(); },
        colors,
        sizes: sizeGroup ? optionsForGroup(sizeGroup).map(option => ({ id: option.id, name: option.name })) : [],
        uppers: upperGroup ? optionsForGroup(upperGroup).map(option => ({ id: option.id, name: option.name })) : [],
        soles: soleGroup ? optionsForGroup(soleGroup).map(option => ({ id: option.id, name: option.name })) : [],
        /** Rango de talla de la ficha al que pertenece una talla (para su ajuste de precio). */
        rangeOf: (size: string) => rangeForSize(size, productRanges),
        /** ECOMM-203: rangos del producto, en el orden de la ficha, con su nombre visible. ECOMM-204: y las tallas que incluyen. */
        ranges: productRanges.map(range => ({ id: range.value, name: range.label, sizes: range.from === range.to ? `Talla ${range.from}` : `Tallas ${range.from} a ${range.to}` })),
        /** ECOMM-203: todos los rangos del producto que contienen una talla (pueden solaparse). */
        rangesOf: (size: string) => productRanges.filter(range => isAllowedSize(size, [range.value], productRanges)).map(range => range.value),
    };
}
