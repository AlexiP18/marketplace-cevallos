import { Injector, Order, OrderLine, OrderProcess, OrderSellerStrategy, PaymentProcess, RequestContext, ShippingLine, StockAllocationStrategy, TransactionalConnection, UserInputError } from '@vendure/core';
import { SellerProfile } from '../multivendor/entities/seller-profile.entity';
import { MarketplaceShippingService } from '../shipping/services/marketplace-shipping.service';
import { CampaignService } from '../campaigns/services/campaign.service';
import { ReservationService } from './reservation.service';

export class MarketplaceSellerStrategy implements OrderSellerStrategy {
    private connection: TransactionalConnection;
    private shipping: MarketplaceShippingService;
    private campaigns: CampaignService;
    async init(injector: Injector) {
        this.connection = injector.get(TransactionalConnection);
        this.shipping = injector.get(MarketplaceShippingService);
        this.campaigns = injector.get(CampaignService);
    }
    async setOrderLineSellerChannel(ctx: RequestContext, line: OrderLine) {
        const sellers = await this.connection.getRepository(ctx, SellerProfile).createQueryBuilder('profile')
            .innerJoinAndSelect('profile.channel', 'channel')
            .innerJoin('product_variant_channels_channel', 'vc', 'vc."channelId" = channel.id AND vc."productVariantId" = :id', { id: line.productVariantId }).getMany();
        if (sellers.length !== 1 || sellers[0].status !== 'ACTIVE') throw new UserInputError('El calzado debe pertenecer a un único almacén activo.');
        return sellers[0].channel;
    }
    async splitOrder(ctx: RequestContext, order: Order) {
        if (await this.connection.getRepository(ctx, Order).count({ where: { aggregateOrderId: order.id } })) return [];
        const groups = new Map<NonNullable<OrderLine['sellerChannelId']>, OrderLine[]>();
        for (const line of order.lines) {
            const channel = await this.setOrderLineSellerChannel(ctx, line);
            line.sellerChannelId = channel.id;
            const group = groups.get(channel.id) || [];
            group.push(line); groups.set(channel.id, group);
        }
        // Cada pedido de taller recibe una copia de la línea de envío; afterSellerOrdersCreated le pone su parte (ECOMM-118).
        return [...groups].map(([channelId, lines]) => ({ channelId, state: 'ArrangingPayment' as const, lines, shippingLines: order.shippingLines }));
    }
    async afterSellerOrdersCreated(ctx: RequestContext, aggregate: Order, children: Order[]) {
        // ECOMM-118: con «Envío por taller», cada pedido lleva la parte de su taller (o su parte del envío comunitario,
        // en partes iguales desde ECOMM-160). El importe cobrado al carrito, con sus descuentos, se reparte en la misma proporción.
        // Pedidos anteriores (Standard/Express): el envío completo va al primer pedido, como antes.
        const breakdown = await this.shipping.sellerShares(ctx, aggregate);
        const amounts = new Map<string, { shipping: number; shippingWithTax: number }>();
        if (breakdown) {
            const order = children.map(child => String(child.channels.find(channel => channel.code !== '__default_channel__')?.id ?? ''));
            const keys = order.filter(key => breakdown.shares.has(key));
            if (keys.length !== children.length) throw new UserInputError('El envío elegido no corresponde a los talleres del carrito. Vuelve a elegir el envío.');
            // ECOMM-235: con el envío gratis de una campaña, los talleres que se sumaron quedan en cero (absorben su parte)
            // y lo cobrado se reparte entre los demás, en proporción a su parte.
            const free = await this.campaigns.freeShippingChannels(ctx, aggregate);
            const split = (total: number) => apportionShipping(total, keys, breakdown.shares, breakdown.total, free);
            const net = split(aggregate.shipping), gross = split(aggregate.shippingWithTax);
            for (const key of keys) amounts.set(key, { shipping: net.get(key)!, shippingWithTax: gross.get(key)! });
        }
        for (const [index, child] of children.entries()) {
            const key = String(child.channels.find(channel => channel.code !== '__default_channel__')?.id ?? '');
            const share = breakdown ? amounts.get(key)! : index === 0 ? { shipping: aggregate.shipping, shippingWithTax: aggregate.shippingWithTax } : { shipping: 0, shippingWithTax: 0 };
            for (const [lineIndex, line] of child.shippingLines.entries()) {
                const original = aggregate.shippingLines[lineIndex];
                const only = lineIndex === 0;
                line.listPrice = only ? share.shippingWithTax : 0;
                line.listPriceIncludesTax = true;
                line.adjustments = breakdown || index !== 0 ? [] : original.adjustments;
                line.taxLines = breakdown || index !== 0 ? [] : original.taxLines;
                if (!breakdown && index === 0) { line.listPrice = original.listPrice; line.listPriceIncludesTax = original.listPriceIncludesTax; }
                await this.connection.getRepository(ctx, ShippingLine).save(line);
            }
            child.shipping = share.shipping;
            child.shippingWithTax = share.shippingWithTax;
            await this.connection.getRepository(ctx, Order).update(child.id, { shipping: share.shipping, shippingWithTax: share.shippingWithTax });
        }
        if (children.reduce((sum, child) => sum + child.totalWithTax, 0) !== aggregate.totalWithTax) throw new UserInputError('Los precios o promociones de los canales no coinciden con el total de la compra. Revisa la configuración antes de reservar.');
        aggregate.sellerOrders = children;
    }
}

/**
 * Reparte el envío cobrado entre los pedidos de cada taller, en proporción a su parte (`shares`); los centavos sobrantes
 * van al último. ECOMM-235: los talleres de `free` (envío gratis de una campaña) quedan en cero y el reparto es entre los
 * demás. Si todos están en `free`, se reparte entre todos (el total cobrado ya es cero).
 */
export function apportionShipping(total: number, keys: readonly string[], shares: ReadonlyMap<string, number>, sharesTotal: number, free: ReadonlySet<string> = new Set()): Map<string, number> {
    const result = new Map<string, number>(keys.map(key => [key, 0]));
    const payers = keys.filter(key => !free.has(key));
    const targets = payers.length ? payers : keys;
    const weight = payers.length === keys.length ? sharesTotal : targets.reduce((sum, key) => sum + (shares.get(key) ?? 0), 0);
    let assigned = 0;
    targets.forEach((key, index) => {
        const amount = index === targets.length - 1 ? total - assigned : weight ? Math.floor(total * (shares.get(key) ?? 0) / weight) : 0;
        result.set(key, amount); assigned += amount;
    });
    return result;
}

export class MarketplaceAllocationStrategy implements StockAllocationStrategy {
    shouldAllocateStock() { return false; } // ReservationService records allocations exactly once under row locks.
}

let reservations: ReservationService;
export async function assertReservationBeforePayment(ctx: RequestContext, order: Order) {
    if (!reservations) throw new UserInputError('El servicio de reservas todavía no está disponible.');
    await reservations.assertNotExpired(ctx, order);
}
export const marketplaceOrderProcess: OrderProcess<string> = {
    init(injector) { reservations = injector.get(ReservationService); },
    async onTransitionStart(from, to, { ctx, order }) {
        if (to === 'ArrangingPayment' && from === 'AddingItems' && !(ctx as any).marketplaceCheckout) return 'Confirma el carrito mediante la cola de reservas.';
        if (from === 'ArrangingPayment' && to === 'AddingItems' && order.type === 'Aggregate') return 'El carrito ya tiene una reserva. Cancela la orden antes de iniciar un carrito diferente.';
        if (['PaymentSettled', 'PaymentAuthorized'].includes(to)) await reservations.assertNotExpired(ctx, order);
    },
    async onTransitionEnd(from, to, { ctx, order }) {
        if (to === 'PaymentSettled') await reservations.markPaid(ctx, order);
        if (to === 'Cancelled') await reservations.markCancelled(ctx, order);
    },
};

export const marketplacePaymentProcess: PaymentProcess<string> = {
    init(injector) { reservations = injector.get(ReservationService); },
    async onTransitionStart(from, to, { ctx, order }) {
        if (to === 'Authorized' || to === 'Settled') await reservations.assertNotExpired(ctx, order);
    },
};
