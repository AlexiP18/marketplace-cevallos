import { Injectable, OnModuleInit } from '@nestjs/common';
import { ProductVariant, TransactionalConnection, UserInputError } from '@vendure/core';
import { Check, EntitySubscriberInterface, Index, InsertEvent, UpdateEvent } from 'typeorm';
import { randomUUID } from 'node:crypto';

Index('product_variant_sku_unique', { synchronize: false })(ProductVariant);
Check('product_variant_sku_format', "sku ~ '^[A-Z0-9][A-Z0-9._-]{0,159}$'")(ProductVariant);

/** Orden de las partes del SKU descriptivo: color, capellada, suela y talla (ECOMM-205). */
const SKU_PARTS = [['color'], ['capellada'], ['suela'], ['talla', 'size']] as const;

const plain = (value: string) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();

/**
 * ECOMM-205: SKU que se lee: código del modelo y luego color, capellada, suela y talla
 * (`VA-01-ROJO-CUERO-PVC-22`). Las opciones de otros grupos van al final. El código de una opción pierde el prefijo
 * de su grupo («talla-22» → «22»). Devuelve '' si no hay con qué armarlo.
 */
export function descriptiveSku(productCode: string, options: Array<{ groupCode: string; code: string }>) {
    const model = plain(productCode).replace(/[^A-Z0-9-]+/g, '-').replace(/-{2,}/g, '-').replace(/^-|-$/g, '').slice(0, 24).replace(/-$/, '');
    const kindOf = (groupCode: string) => SKU_PARTS.findIndex(kinds => kinds.some(kind => groupCode.toLowerCase().includes(kind)));
    const part = (option: { groupCode: string; code: string }) => {
        const kind = kindOf(option.groupCode);
        const prefix = kind >= 0 ? SKU_PARTS[kind].find(word => option.code.toLowerCase().startsWith(`${word}-`)) : undefined;
        return plain(prefix ? option.code.slice(prefix.length + 1) : option.code).replace(/[^A-Z0-9]+/g, '').slice(0, 12);
    };
    const ordered = options.map((option, index) => ({ option, index, kind: kindOf(option.groupCode) }))
        .sort((a, b) => (a.kind < 0 ? SKU_PARTS.length : a.kind) - (b.kind < 0 ? SKU_PARTS.length : b.kind) || a.index - b.index);
    const parts = ordered.map(item => part(item.option)).filter(Boolean);
    if (!model || !parts.length) return '';
    return [model, ...parts].join('-').slice(0, 150);
}

type OptionLike = { id?: number | string; code?: string; groupId?: number | string; group?: { id?: number | string; code?: string } };

@Injectable()
export class VariantSkuSubscriber implements EntitySubscriberInterface<ProductVariant>, OnModuleInit {
    constructor(private connection: TransactionalConnection) {}
    onModuleInit() {
        const subscribers = this.connection.rawConnection.subscribers;
        if (!subscribers.some(subscriber => subscriber instanceof VariantSkuSubscriber)) subscribers.push(this);
    }
    listenTo() { return ProductVariant; }
    /**
     * El SKU lo pone el servidor. Primero uno único al azar; ECOMM-205: si la variante tiene opciones y el producto
     * tiene código, lo reemplaza por el SKU descriptivo, con «-2», «-3»… si ya existe. Los SKU guardados no cambian.
     */
    beforeInsert(event: InsertEvent<ProductVariant>) {
        event.entity.sku = `PV-${randomUUID().replace(/-/g, '').toUpperCase()}`;
        event.entity.customFields = { ...event.entity.customFields, codigoBarras: event.entity.sku };
        const options = (event.entity.options ?? []) as unknown as OptionLike[];
        if (!event.manager || !options.length) return;
        return this.describe(event, options);
    }
    beforeUpdate(event: UpdateEvent<ProductVariant>) {
        if (event.entity?.sku !== undefined && event.entity.sku !== event.databaseEntity?.sku) throw new UserInputError('El SKU se genera automáticamente y no se puede modificar.');
    }

    private async describe(event: InsertEvent<ProductVariant>, options: OptionLike[]) {
        const manager = event.manager;
        const productId = Number((event.entity.product as { id?: number | string } | undefined)?.id ?? (event.entity as { productId?: number | string }).productId);
        if (!Number.isInteger(productId)) return;
        const [product]: Array<{ code: string | null }> = await manager.query('SELECT "customFieldsCodigo" AS code FROM product WHERE id = $1', [productId]);
        const ids = options.map(option => Number(option.id)).filter(Number.isInteger);
        const rows: Array<{ id: number; code: string; groupCode: string }> = ids.length ? await manager.query(
            `SELECT o.id, o.code, g.code AS "groupCode" FROM product_option o JOIN product_option_group g ON g.id = o."groupId" WHERE o.id = ANY($1::int[])`, [ids]) : [];
        const byId = new Map(rows.map(row => [Number(row.id), row]));
        const parts = options.map(option => byId.get(Number(option.id)) ?? { code: option.code ?? '', groupCode: option.group?.code ?? '' }).filter(option => option.code);
        const base = descriptiveSku(product?.code ?? '', parts);
        if (!base) return;
        // Dos variantes iguales creadas a la vez no eligen el mismo sufijo.
        await manager.query('SELECT pg_advisory_xact_lock($1, hashtext($2))', [17917765, base]);
        const taken = new Set((await manager.query('SELECT sku FROM product_variant WHERE sku = $1 OR sku LIKE $2', [base, `${base}-%`]) as Array<{ sku: string }>).map(row => row.sku));
        let sku = base;
        for (let suffix = 2; taken.has(sku); suffix++) sku = `${base}-${suffix}`;
        event.entity.sku = sku;
        event.entity.customFields = { ...event.entity.customFields, codigoBarras: sku };
    }
}
