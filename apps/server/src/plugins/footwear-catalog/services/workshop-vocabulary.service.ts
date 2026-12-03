import { Injectable } from '@nestjs/common';
import { DEFAULT_CHANNEL_CODE } from '@vendure/common/lib/shared-constants';
import { type ID, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';
import {
    buildVocabulary, DEFAULT_SIZE_RANGES, KIND_NOUN, LABEL_MAX, optionsOf, overlappingRange, rangeLabel, sizeRangeError,
    VOCABULARY_KINDS, vocabularyValueCode, type VocabularyKind, type WorkshopVocabularyValue,
} from '../catalog-vocabulary';
import { WorkshopCatalogValue } from '../entities/workshop-catalog-value.entity';

export type SaveWorkshopCatalogValueInput = { id?: ID | null; kind: VocabularyKind; value?: string | null; label: string; sizeFrom?: number | null; sizeTo?: number | null };

/** Columna del producto donde se guarda cada clase de valor (para saber si un valor está en uso). */
const PRODUCT_COLUMN: Record<VocabularyKind, string> = { ESTILO: 'customFieldsEstilo', SUELA: 'customFieldsSuela', CAPELLADA: 'customFieldsCapellada', RANGO_TALLA: 'customFieldsRangotallas' };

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

    /** Mensaje de error si algún valor no es común ni del taller; nada si todos sirven. Lo usan los campos del producto. */
    async validate(ctx: RequestContext, kind: VocabularyKind, value: string | readonly string[] | null | undefined): Promise<string | undefined> {
        const values = (Array.isArray(value) ? value : value ? [value] : []).filter(Boolean) as string[];
        if (!values.length) return;
        const rows = ctx.channel?.code === DEFAULT_CHANNEL_CODE
            ? await this.repo(ctx).find({ where: { kind } })
            : await this.repo(ctx).find({ where: { channelId: Number(ctx.channelId), kind } });
        const allowed = new Set([...optionsOf(buildVocabulary([]), kind), ...rows].map(item => item.value.toLowerCase()));
        const unknown = values.find(item => !allowed.has(item.toLowerCase()));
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
        const vocabulary = buildVocabulary(own.filter(item => item !== existing).map(toValue));

        if (input.kind === 'RANGO_TALLA') {
            const error = sizeRangeError(input.sizeFrom, input.sizeTo);
            if (error) throw new UserInputError(error);
            const common = DEFAULT_SIZE_RANGES.find(range => range.value === (existing?.value ?? input.value));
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

        const noun = KIND_NOUN[input.kind];
        const options = optionsOf(vocabulary, input.kind);
        if (existing) {
            // El código ya está en productos: solo cambia el nombre que se muestra.
            if (options.some(option => option.label.toLowerCase() === label.toLowerCase())) throw new UserInputError(`Ya existe ${noun === 'estilo' ? 'el' : 'la'} ${noun} «${label}».`);
            existing.label = label;
            return this.repo(ctx).save(existing);
        }
        const value = vocabularyValueCode(label);
        if (!value) throw new UserInputError('El nombre necesita letras o números.');
        if (options.some(option => option.value.toLowerCase() === value.toLowerCase() || option.label.toLowerCase() === label.toLowerCase())) {
            throw new UserInputError(`Ya existe ${noun === 'estilo' ? 'el' : 'la'} ${noun} «${label}».`);
        }
        return this.repo(ctx).save(new WorkshopCatalogValue({ channelId, kind: input.kind, value, label, sizeFrom: null, sizeTo: null }));
    }

    /** Quita un valor propio. Un rango común vuelve a su desde/hasta original; un valor en uso no se puede quitar. */
    async remove(ctx: RequestContext, id: ID): Promise<boolean> {
        const row = (await this.list(ctx)).find(item => String(item.id) === String(id));
        if (!row) throw new UserInputError('Ese valor no existe en tu taller.');
        const common = row.kind === 'RANGO_TALLA' && DEFAULT_SIZE_RANGES.some(range => range.value === row.value);
        if (!common) {
            const used = await this.productsUsing(ctx, row.kind, row.value);
            if (used > 0) throw new UserInputError(`«${row.label}» está en ${used === 1 ? '1 producto' : `${used} productos`}. Quítalo de esos productos antes de eliminarlo.`);
        }
        await this.repo(ctx).remove(row);
        return true;
    }

    private async productsUsing(ctx: RequestContext, kind: VocabularyKind, value: string): Promise<number> {
        const column = PRODUCT_COLUMN[kind];
        // El estilo es un texto; las listas se guardan como JSON en texto (["PVC","TR"]).
        const match = kind === 'ESTILO' ? `p."${column}" = $2` : `p."${column}" LIKE $2`;
        const [{ count }] = await this.connection.getRepository(ctx, WorkshopCatalogValue).query(
            `SELECT COUNT(DISTINCT p.id)::int AS count FROM product p JOIN product_channels_channel pc ON pc."productId" = p.id
             WHERE pc."channelId" = $1 AND p."deletedAt" IS NULL AND ${match}`,
            [Number(ctx.channelId), kind === 'ESTILO' ? value : `%${JSON.stringify(value)}%`],
        );
        return Number(count);
    }
}

function toValue(row: WorkshopCatalogValue): WorkshopVocabularyValue {
    return { id: String(row.id), kind: row.kind, value: row.value, label: row.label, sizeFrom: row.sizeFrom, sizeTo: row.sizeTo };
}
