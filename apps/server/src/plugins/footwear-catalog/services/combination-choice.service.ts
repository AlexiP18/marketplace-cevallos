import { Injectable } from '@nestjs/common';
import { ID, Product, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';
import { FootwearCombinationChoice } from '../entities/combination-choice.entity';

type Axis = string[] | null | undefined;
export type SaveCombinationChoiceInput = { productId: ID; colors?: Axis; uppers?: Axis; soles?: Axis; ranges?: Axis; excluded: string[] };

const MAX_ITEMS = 500;
const MAX_LENGTH = 100;

/** ECOMM-220: elección de combinaciones de un producto. Solo define las filas de la tabla: no crea ni elimina variantes. */
@Injectable()
export class CombinationChoiceService {
    constructor(private connection: TransactionalConnection) {}

    async find(ctx: RequestContext, productId: ID) {
        const product = await this.product(ctx, productId);
        return this.connection.getRepository(ctx, FootwearCombinationChoice).findOne({ where: { productId: Number(product.id), channelId: Number(ctx.channelId) } });
    }

    async save(ctx: RequestContext, input: SaveCombinationChoiceInput) {
        const product = await this.product(ctx, input.productId);
        // Los ids llegan ya decodificados como números; se guardan como texto, igual que los usa la tabla.
        const list = (axis: Axis) => axis ? [...new Set(axis.map(String))] : null;
        const excluded = list(input.excluded) ?? [];
        const axes = { colors: list(input.colors), uppers: list(input.uppers), soles: list(input.soles), ranges: list(input.ranges) };
        for (const items of [...Object.values(axes), excluded]) {
            if (items && (items.length > MAX_ITEMS || items.some(item => !item || item.length > MAX_LENGTH))) throw new UserInputError('La elección de combinaciones no es válida. Vuelve a abrir «Elegir combinaciones».');
        }
        if ([axes.colors, axes.uppers, axes.soles].some(items => items && !items.length)) throw new UserInputError('Marca al menos un color, una capellada y una suela.');
        const repository = this.connection.getRepository(ctx, FootwearCombinationChoice);
        await repository.upsert({ productId: Number(product.id), channelId: Number(ctx.channelId), ...axes, excluded }, ['productId', 'channelId']);
        return repository.findOneByOrFail({ productId: Number(product.id), channelId: Number(ctx.channelId) });
    }

    private async product(ctx: RequestContext, productId: ID) {
        const product = await this.connection.findOneInChannel(ctx, Product, productId, ctx.channelId);
        if (!product || product.deletedAt) throw new UserInputError('El producto no pertenece a este almacén.');
        return product;
    }
}
