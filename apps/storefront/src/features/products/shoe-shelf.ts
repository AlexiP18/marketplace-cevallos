import 'server-only';
import {cacheLife, cacheTag} from 'next/cache';
import {query} from '@/platform/vendure/api';
import {ShelfModelsQuery} from './graphql';
import {getShoePhoto, type ShoePhotoData} from './shoe-photos';

export interface ShelfModel {id: string; name: string; photo: ShoePhotoData}

/**
 * Modelos publicados con foto de estudio (ECOMM-245), para mostrarlos en etiquetas de caja. Deja fuera las fotos que no
 * cargan y las de ambiente, en las que no se puede separar el calzado del fondo. Vacía si la consulta falla.
 */
export async function getShelfModels(locale: string): Promise<ShelfModel[]> {
    try {return await cachedShelfModels(locale);} catch {return [];}
}

async function cachedShelfModels(locale: string): Promise<ShelfModel[]> {
    'use cache';
    cacheLife('hours');
    cacheTag('products');

    const result = await query(ShelfModelsQuery, {input: {groupByProduct: true, take: 24}}, {languageCode: locale});
    const models = await Promise.all(result.data.search.items.map(async item => {
        const photo = item.productAsset ? await getShoePhoto(item.productAsset.preview) : null;
        return photo?.box ? [{id: String(item.productId), name: item.productName, photo}] : [];
    }));
    return models.flat();
}
