import { Injectable } from '@nestjs/common';
import { CustomerService, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';
import sharp from 'sharp';
import { AVATAR_MESSAGES, AVATAR_SIZE, parseAvatarDataUrl } from './customer-avatar';
import { CustomerAvatar } from './customer-avatar.entity';

/**
 * ECOMM-228: foto de perfil del cliente con sesión. Valida el recorte que manda la tienda (tipo, tamaño y firma), lo
 * vuelve a codificar a WebP cuadrado de 320 px (sin metadatos, como la ubicación GPS) y lo guarda en `customer_avatar`.
 */
@Injectable()
export class CustomerAvatarService {
    constructor(private connection: TransactionalConnection, private customers: CustomerService) {}

    private async customerId(ctx: RequestContext): Promise<number> {
        const customer = ctx.activeUserId ? await this.customers.findOneByUserId(ctx, ctx.activeUserId) : undefined;
        if (!customer) throw new UserInputError(AVATAR_MESSAGES['no-customer']);
        return Number(customer.id);
    }

    async get(ctx: RequestContext): Promise<string | null> {
        const customerId = await this.customerId(ctx);
        const row = await this.connection.getRepository(ctx, CustomerAvatar).findOne({ where: { customerId } });
        return row ? `data:${row.mimeType};base64,${row.data.toString('base64')}` : null;
    }

    async set(ctx: RequestContext, image: string): Promise<string> {
        const customerId = await this.customerId(ctx);
        const parsed = parseAvatarDataUrl(image);
        if ('problem' in parsed) throw new UserInputError(AVATAR_MESSAGES[parsed.problem]);
        let data: Buffer;
        try {
            const meta = await sharp(parsed.bytes).metadata();
            if (!meta.width || !meta.height || Math.min(meta.width, meta.height) < 64 || Math.max(meta.width, meta.height) > 4096) throw new UserInputError(AVATAR_MESSAGES.dimensions);
            data = await sharp(parsed.bytes).rotate().resize(AVATAR_SIZE, AVATAR_SIZE, { fit: 'cover' }).webp({ quality: 82 }).toBuffer();
        } catch (error) {
            if (error instanceof UserInputError) throw error;
            throw new UserInputError(AVATAR_MESSAGES.unreadable);
        }
        const repository = this.connection.getRepository(ctx, CustomerAvatar);
        const existing = await repository.findOne({ where: { customerId } });
        await repository.save(Object.assign(existing ?? new CustomerAvatar({ customerId }), { mimeType: 'image/webp', data, bytes: data.length }));
        return `data:image/webp;base64,${data.toString('base64')}`;
    }

    async remove(ctx: RequestContext): Promise<boolean> {
        const customerId = await this.customerId(ctx);
        await this.connection.getRepository(ctx, CustomerAvatar).delete({ customerId });
        return true;
    }
}
