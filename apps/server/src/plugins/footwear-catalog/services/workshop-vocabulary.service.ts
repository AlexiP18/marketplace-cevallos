import { Injectable } from '@nestjs/common';
import { DEFAULT_CHANNEL_CODE } from '@vendure/common/lib/shared-constants';
import { type ID, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';
import {
    buildVocabulary, COMMON_OPTIONS, DEFAULT_SIZE_RANGES, KIND_NOUN, LABEL_MAX, LEGACY_OPTIONS,
    optionsOf, overlappingRange, rangeLabel, sizeRangeError, VOCABULARY_KINDS, vocabularyValueCode, type VocabularyKind,
    type WorkshopVocabularyValue,
} from '../catalog-vocabulary';
import { hexFromColorCode } from '../product-rules';
import { WorkshopCatalogValue } from '../entities/workshop-catalog-value.entity';

export type SaveWorkshopCatalogValueInput = {
    id?: ID | null; kind: VocabularyKind; value?: string | null; label: string; sizeFrom?: number | null; sizeTo?: number | null;
    /** ECOMM-195: código del color (HEX, rgb() o cmyk()); se guarda en HEX. */
    colorCode?: string | null;
};

/** Columna del producto donde se guarda cada clase de valor (para saber si un valor está en uso). */
const PRODUCT_COLUMN: Record<Exclude<VocabularyKind, 'COLOR'>, string> = { ESTILO: 'customFieldsEstilo', SUELA: 'customFieldsSuela', CAPELLADA: 'customFieldsCapellada', RANGO_TALLA: 'customFieldsRangotallas' };
/** Grupo de opciones de las variantes con cada clase de valor (`calzado-suela-<producto>`); el estilo y el rango no son opciones. */
const VARIANT_GROUP: Partial<Record<VocabularyKind, string>> = { SUELA: 'calzado-suela', CAPELLADA: 'calzado-capellada' };
const COMMON = COMMON_OPTIONS;
const article = (kind: VocabularyKind) => kind === 'CAPELLADA' || kind === 'SUELA' ? 'la' : 'el';

/**
 * ECOMM-186: valores propios de cada taller para el formulario del producto. Se guardan por canal; un taller no ve
 * ni puede usar los de otro. El superadministrador, en el canal principal, puede usar los de cualquier taller porque
 * edita productos de todos.
 */
@Injectable()
export class WorkshopVocabularyService {
    constructor(private connection: TransactionalConnection) {}

    private repo(ctx: RequestContext) { return this.connection.getRepository(ctx, WorkshopCatalogValue); }

    list(ctx: RequestContext): Promise<WorkshopCatalogValue[]> {
        return this.repo(ctx).find({ where: { channelId: Number(ctx.channelId) }, order: { kind: 'ASC', label: 'ASC' } });
    }

    async vocabulary(ctx: RequestContext) {
        return buildVocabulary((await this.list(ctx)).map(toValue));
    }

    /**
     * Mensaje de error si algún valor no sirve; nada si todos sirven. Lo usan los campos del producto. Valen los comunes
     * que el taller no eliminó (también los ocultos), los propios y los heredados (la capellada «Otro»).
     */
    async validate(ctx: RequestContext, kind: VocabularyKind, value: string | readonly string[] | null | undefined): Promise<string | undefined> {
        const values = (Array.isArray(value) ? value : value ? [value] : []).filter(Boolean) as string[];
        if (!values.length) return;
        const legacy = LEGACY_OPTIONS[kind] ?? [];
        // El superadministrador, en el canal principal, edita productos de todos los talleres.
        const allowed = ctx.channel?.code === DEFAULT_CHANNEL_CODE
            ? [...COMMON[kind], ...legacy, ...(await this.repo(ctx).find({ where: { kind, removed: false } }))]
            : [...optionsOf(await this.vocabulary(ctx), kind), ...legacy];
        const known = new Set(allowed.map(item => item.value.toLowerCase()));
        const unknown = values.find(item => !known.has(item.toLowerCase()));
        if (unknown) return `«${unknown}» no es ${kind === 'CAPELLADA' || kind === 'SUELA' ? 'una' : 'un'} ${KIND_NOUN[kind]} de tu taller. Agrégalo desde el formulario del producto con «Administrar».`;
    }

    async save(ctx: RequestContext, input: SaveWorkshopCatalogValueInput): Promise<WorkshopCatalogValue> {
        if (!VOCABULARY_KINDS.includes(input.kind)) throw new UserInputError('Tipo de valor desconocido.');
        const label = (input.label ?? '').trim().replace(/\s+/g, ' ');
        if (!label || label.length > LABEL_MAX) throw new UserInputError(`Escribe un nombre de 1 a ${LABEL_MAX} caracteres.`);
        const channelId = Number(ctx.channelId);
        const own = await this.list(ctx);
        const existing = input.id != null ? own.find(item => String(item.id) === String(input.id)) : undefined;
        if (input.id != null && !existing) throw new UserInputError('Ese valor no existe en tu taller.');
        if (existing?.removed) throw new UserInputError('Restaura ese valor antes de cambiarlo.');
        const vocabulary = buildVocabulary(own.filter(item => item !== existing).map(toValue));

        if (input.kind === 'RANGO_TALLA') {
            const error = sizeRangeError(input.sizeFrom, input.sizeTo);
            if (error) throw new UserInputError(error);
            const common = DEFAULT_SIZE_RANGES.find(range => range.value === (existing?.value ?? input.value));
            if (common && own.some(item => item.kind === 'RANGO_TALLA' && item.value === common.value && item.removed)) throw new UserInputError(`Restaura el rango ${common.label} antes de cambiarlo.`);
            const value = existing?.value ?? common?.value ?? vocabularyValueCode(label);
            if (!value) throw new UserInputError('El nombre del rango necesita letras o números.');
            if (!existing && !common && vocabulary.ranges.some(range => range.value.toLowerCase() === value.toLowerCase() || range.label.toLowerCase() === label.toLowerCase())) {
                throw new UserInputError(`Ya existe el rango «${label}».`);
            }
            // Una talla pertenece a un solo rango: así cada variante tiene un único ajuste de precio por rango.
            const clash = overlappingRange(vocabulary.ranges, { value, from: input.sizeFrom!, to: input.sizeTo! });
            if (clash) throw new UserInputError(`Se cruza con ${rangeLabel(clash)}. Ajusta primero ese rango para que no compartan tallas.`);
            const row = existing ?? own.find(item => item.kind === 'RANGO_TALLA' && item.value === value)
                ?? new WorkshopCatalogValue({ channelId, kind: 'RANGO_TALLA', value });
            row.label = common ? common.label : label;
            row.sizeFrom = input.sizeFrom!;
            row.sizeTo = input.sizeTo!;
            return this.repo(ctx).save(row);
        }

        if (input.kind === 'COLOR') return this.saveColor(ctx, input, label, own, existing, vocabulary.colores);

        const noun = KIND_NOUN[input.kind];
        const options = optionsOf(vocabulary, input.kind);
        if (existing && COMMON[input.kind].some(option => option.value.toLowerCase() === existing.value.toLowerCase())) {
            throw new UserInputError('Los valores comunes no se renombran. Puedes ocultarlo o eliminarlo para tu taller.');
        }
        if (existing) {
            // El código ya está en productos: solo cambia el nombre que se muestra.
            if (options.some(option => option.label.toLowerCase() === label.toLowerCase())) throw new UserInputError(`Ya existe ${noun === 'estilo' ? 'el' : 'la'} ${noun} «${label}».`);
            existing.label = label;
            return this.repo(ctx).save(existing);
        }
        const value = vocabularyValueCode(label);
        if (!value) throw new UserInputError('El nombre necesita letras o números.');
        // ECOMM-187: volver a agregar un valor común que el taller eliminó lo restaura con su nombre común.
        const removed = own.find(item => item.kind === input.kind && item.removed && item.value.toLowerCase() === value.toLowerCase());
        if (removed) {
            removed.removed = false;
            removed.hidden = false;
            return this.repo(ctx).save(removed);
        }
        if (options.some(option => option.value.toLowerCase() === value.toLowerCase() || option.label.toLowerCase() === label.toLowerCase())) {
            throw new UserInputError(`Ya existe ${noun === 'estilo' ? 'el' : 'la'} ${noun} «${label}».`);
        }
        return this.repo(ctx).save(new WorkshopCatalogValue({ channelId, kind: input.kind, value, label, sizeFrom: null, sizeTo: null }));
    }

    /**
     * ECOMM-195: color de la paleta del taller. Su código es el nombre, que es lo que guardan las combinaciones del
     * producto; por eso un color en uso no cambia de nombre (sí de tono). Los colores comunes no se editan: se ocultan o
     * se eliminan para el taller, como los demás valores comunes.
     */
    private async saveColor(ctx: RequestContext, input: SaveWorkshopCatalogValueInput, label: string, own: WorkshopCatalogValue[],
        existing: WorkshopCatalogValue | undefined, colors: ReturnType<typeof buildVocabulary>['colores']): Promise<WorkshopCatalogValue> {
        const code = hexFromColorCode(input.colorCode ?? '');
        if (!code) throw new UserInputError('Indica el tono del color en HEX (#RRGGBB), RGB o CMYK.');
        const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
        if (existing) {
            if (this.isCommon('COLOR', existing.value)) throw new UserInputError('Los colores comunes no se editan. Puedes ocultarlo o eliminarlo para tu taller y crear uno propio.');
            if (!same(existing.label, label)) {
                if (colors.some(option => same(option.label, label))) throw new UserInputError(`Ya existe el color «${label}».`);
                await this.assertUnused(ctx, 'COLOR', existing.value, existing.label, true);
                existing.value = label;
                existing.label = label;
            }
            existing.colorCode = code;
            return this.repo(ctx).save(existing);
        }
        const removed = own.find(item => item.kind === 'COLOR' && item.removed && same(item.value, label));
        if (removed) {
            removed.removed = false;
            removed.hidden = false;
            return this.repo(ctx).save(removed);
        }
        if (colors.some(option => same(option.value, label) || same(option.label, label))) throw new UserInputError(`Ya existe el color «${label}».`);
        return this.repo(ctx).save(new WorkshopCatalogValue({ channelId: Number(ctx.channelId), kind: 'COLOR', value: label, label, sizeFrom: null, sizeTo: null, colorCode: code }));
    }

    /**
     * Quita un valor propio, o devuelve un valor común a su estado original (visible, sin eliminar y con su desde/hasta).
     * Un valor propio en uso en algún producto del taller o en sus variantes no se puede quitar.
     */
    async remove(ctx: RequestContext, id: ID): Promise<boolean> {
        const row = (await this.list(ctx)).find(item => String(item.id) === String(id));
        if (!row) throw new UserInputError('Ese valor no existe en tu taller.');
        if (!this.isCommon(row.kind, row.value)) await this.assertUnused(ctx, row.kind, row.value, row.label);
        // ECOMM-187: restablecer un rango común oculto le devuelve sus tallas comunes, pero sigue oculto.
        if (this.isCommon(row.kind, row.value) && !row.removed && row.hidden) {
            Object.assign(row, { sizeFrom: null, sizeTo: null });
            await this.repo(ctx).save(row);
            return true;
        }
        // Restaurar un rango común eliminado no puede cruzarlo con los rangos que el taller creó entre tanto.
        const common = row.kind === 'RANGO_TALLA' ? DEFAULT_SIZE_RANGES.find(range => range.value === row.value) : undefined;
        if (common && row.removed) {
            const others = buildVocabulary((await this.list(ctx)).filter(item => String(item.id) !== String(row.id)).map(toValue)).ranges;
            const clash = overlappingRange(others, common);
            if (clash) throw new UserInputError(`${rangeLabel(common)} se cruza con ${rangeLabel(clash)}. Ajusta o elimina ese rango antes de restaurarlo.`);
        }
        await this.repo(ctx).remove(row);
        return true;
    }

    /** ECOMM-187: muestra u oculta un valor en las listas del taller. Ocultarlo no lo quita de los productos que ya lo tienen. */
    async setHidden(ctx: RequestContext, kind: VocabularyKind, value: string, hidden: boolean): Promise<WorkshopCatalogValue> {
        const row = await this.commonOrOwnRow(ctx, kind, value);
        if (row.removed) throw new UserInputError('Restaura ese valor antes de mostrarlo u ocultarlo.');
        row.hidden = hidden;
        return this.repo(ctx).save(row);
    }

    /** ECOMM-187: elimina un valor común solo para el taller, si ningún producto del taller ni sus variantes lo usan. */
    async removeCommon(ctx: RequestContext, kind: VocabularyKind, value: string): Promise<WorkshopCatalogValue> {
        if (!this.isCommon(kind, value)) throw new UserInputError('Solo los valores comunes se eliminan así; los de tu taller se quitan con «Eliminar».');
        const row = await this.commonOrOwnRow(ctx, kind, value);
        if (row.removed) return row;
        await this.assertUnused(ctx, kind, row.value, row.label);
        Object.assign(row, { removed: true, hidden: false, sizeFrom: null, sizeTo: null });
        return this.repo(ctx).save(row);
    }

    private isCommon(kind: VocabularyKind, value: string) {
        return COMMON[kind].some(option => option.value.toLowerCase() === value.toLowerCase());
    }

    /** Fila del taller para un valor: la propia, o la de un valor común (se crea si el taller aún no lo había tocado). */
    private async commonOrOwnRow(ctx: RequestContext, kind: VocabularyKind, value: string): Promise<WorkshopCatalogValue> {
        if (!VOCABULARY_KINDS.includes(kind)) throw new UserInputError('Tipo de valor desconocido.');
        const own = (await this.list(ctx)).find(item => item.kind === kind && item.value.toLowerCase() === value.toLowerCase());
        if (own) return own;
        const common = COMMON[kind].find(option => option.value.toLowerCase() === value.toLowerCase());
        if (!common) throw new UserInputError('Ese valor no existe en tu taller.');
        return new WorkshopCatalogValue({ channelId: Number(ctx.channelId), kind, value: common.value, label: common.label, sizeFrom: null, sizeTo: null, hidden: false, removed: false });
    }

    private async assertUnused(ctx: RequestContext, kind: VocabularyKind, value: string, label: string, rename = false) {
        const used = await this.productsUsing(ctx, kind, value);
        if (!used) return;
        if (rename) {
            throw new UserInputError(`No se puede cambiar el nombre del color «${label}»: ${used === 1 ? '1 producto lo usa' : `${used} productos lo usan`} en sus combinaciones de color. Puedes cambiar su tono, o crear un color nuevo y usarlo en esos productos.`);
        }
        const feminine = kind === 'CAPELLADA' || kind === 'SUELA';
        const it = feminine ? 'la' : 'lo';
        const where = VARIANT_GROUP[kind] ? ' en sus datos o en sus variantes' : kind === 'COLOR' ? ' en sus combinaciones de color' : '';
        throw new UserInputError(`No se puede eliminar ${article(kind)} ${KIND_NOUN[kind]} «${label}»: ${used === 1 ? `1 producto ${it} usa` : `${used} productos ${it} usan`}${where}. Elimina esos productos y sus variantes, o quíta${it} de ellos, antes de eliminar${it}.`);
    }

    /** Productos vigentes del taller que usan el valor en sus datos o, si es suela o capellada, en sus variantes vigentes. */
    async productsUsing(ctx: RequestContext, kind: VocabularyKind, value: string): Promise<number> {
        const params: unknown[] = [Number(ctx.channelId)];
        const param = (item: unknown) => { params.push(item); return `$${params.length}`; };
        if (kind === 'COLOR') {
            // ECOMM-195: las combinaciones guardan el nombre de cada color (primario, secundario y terciario).
            const name = param(value);
            const [{ count }] = await this.connection.getRepository(ctx, WorkshopCatalogValue).query(
                `SELECT COUNT(DISTINCT p.id)::int AS count FROM product p JOIN product_channels_channel pc ON pc."productId" = p.id
                 WHERE pc."channelId" = $1 AND p."deletedAt" IS NULL AND jsonb_typeof(p."customFieldsCombinacionescolores"::jsonb) = 'array'
                   AND EXISTS (SELECT 1 FROM jsonb_array_elements(p."customFieldsCombinacionescolores"::jsonb) c
                                WHERE lower(c->>'primarioNombre') = lower(${name}) OR lower(c->>'secundarioNombre') = lower(${name})
                                   OR lower(c->>'terciarioNombre') = lower(${name}))`, params);
            return count;
        }
        const column = PRODUCT_COLUMN[kind];
        // El estilo es un texto; las listas se guardan como JSON en texto (["PVC","TR"]).
        const conditions = [kind === 'ESTILO' ? `lower(p."${column}") = lower(${param(value)})` : `p."${column}" ILIKE ${param(`%${JSON.stringify(value)}%`)}`];
        const group = VARIANT_GROUP[kind];
        if (group) {
            const name = param(value);
            conditions.push(`EXISTS (SELECT 1 FROM product_variant v
                JOIN product_variant_options_product_option vo ON vo."productVariantId" = v.id
                JOIN product_option o ON o.id = vo."productOptionId" AND o."deletedAt" IS NULL
                JOIN product_option_group g ON g.id = o."groupId"
                WHERE v."productId" = p.id AND v."deletedAt" IS NULL AND (g.code = ${param(group)} OR g.code LIKE ${param(`${group}-%`)})
                AND (lower(o.code) = lower(${name}) OR EXISTS (SELECT 1 FROM product_option_translation ot
                    WHERE ot."baseId" = o.id AND lower(ot.name) = lower(${name}))))`);
        }
        const [{ count }] = await this.connection.getRepository(ctx, WorkshopCatalogValue).query(
            `SELECT COUNT(DISTINCT p.id)::int AS count FROM product p JOIN product_channels_channel pc ON pc."productId" = p.id
             WHERE pc."channelId" = $1 AND p."deletedAt" IS NULL AND (${conditions.join(' OR ')})`, params);
        return Number(count);
    }
}

function toValue(row: WorkshopCatalogValue): WorkshopVocabularyValue {
    return { id: String(row.id), kind: row.kind, value: row.value, label: row.label, sizeFrom: row.sizeFrom, sizeTo: row.sizeTo, hidden: row.hidden, removed: row.removed, colorCode: row.colorCode };
}
