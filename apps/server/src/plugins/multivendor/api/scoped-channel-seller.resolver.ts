import { Args, Query, Resolver } from '@nestjs/graphql';
import { Allow, Channel, ChannelService, Ctx, ID, ListQueryOptions, Permission, RequestContext, Seller, SellerService, VendureEntity } from '@vendure/core';

/**
 * Sustituye las consultas `channels`, `channel`, `sellers` y `seller` de la Admin API (mismo nombre y permisos).
 * Vendure las responde sin filtrar por usuario: un administrador de almacén con ReadChannel/ReadSeller veía los
 * canales y vendedores de toda la plataforma. Fuera del superadministrador, se limitan a los canales del usuario
 * y a los vendedores de esos canales; el filtro se fuerza con AND para que no pueda anularse desde la consulta.
 */
@Resolver()
export class ScopedChannelSellerResolver {
    constructor(private channelService: ChannelService, private sellerService: SellerService) {}

    private isSuperadmin(ctx: RequestContext) {
        return ctx.userHasAllPermissions([Permission.SuperAdmin]);
    }

    /** Canales en los que el usuario tiene algún permiso (los de su sesión). */
    private channelIds(ctx: RequestContext): string[] {
        return (ctx.session?.user?.channelPermissions ?? []).map(channel => String(channel.id));
    }

    private async sellerIds(ctx: RequestContext): Promise<string[]> {
        const ids = this.channelIds(ctx);
        if (!ids.length) return [];
        const { items } = await this.channelService.findAll(ctx, { filter: { id: { in: ids } }, take: ids.length }, ['seller']);
        return [...new Set(items.flatMap(channel => (channel.seller ? [String(channel.seller.id)] : [])))];
    }

    private scoped<T extends VendureEntity>(options: ListQueryOptions<T> | undefined, ids: string[]): ListQueryOptions<T> {
        return { ...options, filter: { ...(options?.filter ?? {}), id: { in: ids.length ? ids : ['-1'] } }, filterOperator: 'AND' } as ListQueryOptions<T>;
    }

    @Query()
    @Allow(Permission.ReadSettings, Permission.ReadChannel)
    async channels(@Ctx() ctx: RequestContext, @Args() args: { options?: ListQueryOptions<Channel> }) {
        return this.channelService.findAll(ctx, this.isSuperadmin(ctx) ? args.options : this.scoped(args.options, this.channelIds(ctx)));
    }

    @Query()
    @Allow(Permission.ReadSettings, Permission.ReadChannel)
    async channel(@Ctx() ctx: RequestContext, @Args() args: { id: ID }) {
        if (!this.isSuperadmin(ctx) && !this.channelIds(ctx).includes(String(args.id))) return null;
        return this.channelService.findOne(ctx, args.id);
    }

    @Query()
    @Allow(Permission.ReadSeller)
    async sellers(@Ctx() ctx: RequestContext, @Args() args: { options?: ListQueryOptions<Seller> }) {
        return this.sellerService.findAll(ctx, this.isSuperadmin(ctx) ? args.options : this.scoped(args.options, await this.sellerIds(ctx)));
    }

    @Query()
    @Allow(Permission.ReadSeller)
    async seller(@Ctx() ctx: RequestContext, @Args() args: { id: ID }) {
        if (!this.isSuperadmin(ctx) && !(await this.sellerIds(ctx)).includes(String(args.id))) return null;
        return this.sellerService.findOne(ctx, args.id);
    }
}
