import { Injectable } from '@nestjs/common';
import { ForbiddenError, ID, Permission, RequestContext, SessionService, TransactionalConnection, User, UserInputError } from '@vendure/core';
import { SellerProfileService } from '../../multivendor/services/seller-profile.service';
import { SellerProfileStatus } from '../../multivendor/types';
import { ReputationStrike } from '../entities/reputation-strike.entity';
import {
    customerIsBlocked, isStrikeCategory, MAX_STRIKES, reputationLevel, sellerBlockReason, strikeCategoryLabel, validateStrikeText,
    type StrikeStatus, type StrikeTarget,
} from '../reputation-rules';

type StrikeRow = {
    id: number; createdAt: Date; target: StrikeTarget; sellerProfileId: number; customerId: number | null; orderCode: string | null;
    category: string; reason: string; status: StrikeStatus; closedAt: Date | null; closedReason: string | null;
    workshopName: string; workshopSlug: string; customerName: string | null; customerEmail: string | null;
};

/** Estados de un pedido que el comprador ya confirmó: un carrito o un borrador todavía no admiten strike. */
const OPEN_CART_STATES = ['Created', 'Draft', 'AddingItems'];
const UNIQUE_VIOLATION = '23505';
export const WORKSHOP_STRIKE_ACTIVE = 'Tu taller ya tiene un strike vigente con este cliente. Mientras siga vigente no puedes registrar otro; si persiste el problema, el GAD Cevallos revisa el caso.';

const text = (value: string | null | undefined, what: string) => {
    const checked = validateStrikeText(value, what);
    if ('error' in checked) throw new UserInputError(checked.error);
    return checked.value;
};

/**
 * Reputación del marketplace (ECOMM-152).
 *
 * - El GAD Cevallos (superadministrador) registra los strikes de los talleres; con el tercero el taller queda bloqueado
 *   (`SellerProfileService.blockForStrikes`) y solo él restituye el acceso.
 * - Cada taller registra strikes a sus clientes, uno por pedido; el total por cliente es 3, de uno o varios talleres.
 *   Con el tercero se cierran sus sesiones y ya no entra a la tienda (`CustomerReputationAuthenticationStrategy`).
 *
 * Consulta de reporte entre dominios (RNF-08): lee `seller_profile`, `customer` y `order` solo para mostrar nombres y
 * validar que el pedido sea del taller; los cambios de estado del taller pasan por `SellerProfileService`.
 */
@Injectable()
export class ReputationService {
    constructor(
        private connection: TransactionalConnection,
        private sellerProfiles: SellerProfileService,
        private sessions: SessionService,
    ) {}

    private repo(ctx: RequestContext) {
        return this.connection.getRepository(ctx, ReputationStrike);
    }

    isSuperadmin(ctx: RequestContext) {
        return ctx.userHasAllPermissions([Permission.SuperAdmin]);
    }

    assertSuperadmin(ctx: RequestContext) {
        if (!this.isSuperadmin(ctx)) throw new ForbiddenError();
    }

    /** Taller del canal activo; el superadministrador no tiene uno. */
    private async ownProfileId(ctx: RequestContext): Promise<number> {
        if (this.isSuperadmin(ctx) || !ctx.userHasAllPermissions([Permission.UpdateSeller])) throw new ForbiddenError();
        const profile = await this.sellerProfiles.findByChannel(ctx, ctx.channelId);
        if (!profile) throw new ForbiddenError();
        return Number(profile.id);
    }

    // ---------- Lectura ----------

    private async strikeRows(ctx: RequestContext, where: string, params: unknown[]): Promise<StrikeRow[]> {
        return this.repo(ctx).query(
            `SELECT s.id, s."createdAt", s.target, s."sellerProfileId", s."customerId", s."orderCode", s.category, s.reason, s.status,
                    s."closedAt", s."closedReason", sp."businessName" AS "workshopName", sp.slug AS "workshopSlug",
                    NULLIF(trim(concat_ws(' ', c."firstName", c."lastName")), '') AS "customerName", c."emailAddress" AS "customerEmail"
               FROM marketplace_reputation_strike s
               JOIN seller_profile sp ON sp.id = s."sellerProfileId"
               LEFT JOIN customer c ON c.id = s."customerId"
              WHERE ${where}
              ORDER BY (s.status = 'ACTIVE') DESC, s."createdAt" DESC, s.id DESC
              LIMIT 200`,
            params,
        );
    }

    private view(row: StrikeRow) {
        return {
            id: row.id,
            createdAt: row.createdAt,
            target: row.target,
            category: row.category,
            categoryLabel: strikeCategoryLabel(row.target, row.category),
            reason: row.reason,
            status: row.status,
            orderCode: row.orderCode,
            workshopId: row.sellerProfileId,
            workshopName: row.workshopName,
            customerId: row.customerId,
            customerName: row.customerName ?? row.customerEmail ?? null,
            closedAt: row.closedAt,
            closedReason: row.closedReason,
        };
    }

    async activeCount(ctx: RequestContext, target: StrikeTarget, key: number): Promise<number> {
        const column = target === 'SELLER' ? '"sellerProfileId"' : '"customerId"';
        const [row] = await this.repo(ctx).query(
            `SELECT count(*)::int AS count FROM marketplace_reputation_strike WHERE target = $1 AND ${column} = $2 AND status = 'ACTIVE'`,
            [target, key],
        );
        return Number(row?.count ?? 0);
    }

    /** Talleres con sus strikes activos (superadministrador). Los bloqueados y los que tienen strikes van primero. */
    async sellerReputations(ctx: RequestContext, options?: { search?: string | null; onlyWithStrikes?: boolean | null }) {
        this.assertSuperadmin(ctx);
        const params: unknown[] = [];
        const conditions = [`sp.status <> 'REJECTED'`, `sp.status <> 'PENDING_APPROVAL'`];
        const search = options?.search?.trim();
        if (search) { params.push(`%${search}%`); conditions.push(`(sp."businessName" ILIKE $${params.length} OR sp.slug ILIKE $${params.length})`); }
        const rows: Array<{ id: number; businessName: string; slug: string; status: string; active: number; total: number; lastStrikeAt: Date | null }> = await this.repo(ctx).query(
            `SELECT sp.id, sp."businessName", sp.slug, sp.status,
                    count(s.id) FILTER (WHERE s.status = 'ACTIVE')::int AS active, count(s.id)::int AS total, max(s."createdAt") AS "lastStrikeAt"
               FROM seller_profile sp
               LEFT JOIN marketplace_reputation_strike s ON s."sellerProfileId" = sp.id AND s.target = 'SELLER'
              WHERE ${conditions.join(' AND ')}
              GROUP BY sp.id
             ${options?.onlyWithStrikes ? 'HAVING count(s.id) > 0' : ''}
              ORDER BY (sp.status = 'BLOCKED') DESC, count(s.id) FILTER (WHERE s.status = 'ACTIVE') DESC, sp."businessName" ASC
              LIMIT 300`,
            params,
        );
        return rows.map(row => this.sellerView(row));
    }

    private sellerView(row: { id: number; businessName: string; slug: string; status: string; active: number; total: number; lastStrikeAt: Date | null }) {
        const level = reputationLevel(row.active);
        return {
            sellerProfileId: row.id, workshopName: row.businessName, slug: row.slug, status: row.status,
            active: level.active, max: level.max, total: Number(row.total), lastStrikeAt: row.lastStrikeAt,
            // El bloqueo del taller es su estado: lo levanta solo «Restituir acceso».
            blocked: row.status === SellerProfileStatus.BLOCKED,
        };
    }

    private async sellerSummary(ctx: RequestContext, sellerProfileId: number) {
        const [row] = await this.repo(ctx).query(
            `SELECT sp.id, sp."businessName", sp.slug, sp.status,
                    count(s.id) FILTER (WHERE s.status = 'ACTIVE')::int AS active, count(s.id)::int AS total, max(s."createdAt") AS "lastStrikeAt"
               FROM seller_profile sp
               LEFT JOIN marketplace_reputation_strike s ON s."sellerProfileId" = sp.id AND s.target = 'SELLER'
              WHERE sp.id = $1 GROUP BY sp.id`,
            [sellerProfileId],
        );
        if (!row) throw new UserInputError('No se encontró el taller.');
        return this.sellerView(row);
    }

    /** Clientes con strikes (superadministrador). Los bloqueados primero. */
    async customerReputations(ctx: RequestContext, options?: { search?: string | null }) {
        this.assertSuperadmin(ctx);
        const params: unknown[] = [];
        let condition = 'TRUE';
        const search = options?.search?.trim();
        if (search) {
            params.push(`%${search}%`);
            condition = `(c."emailAddress" ILIKE $1 OR concat_ws(' ', c."firstName", c."lastName") ILIKE $1)`;
        }
        const rows = await this.repo(ctx).query(
            `SELECT c.id, c."firstName", c."lastName", c."emailAddress",
                    count(s.id) FILTER (WHERE s.status = 'ACTIVE')::int AS active, count(s.id)::int AS total, max(s."createdAt") AS "lastStrikeAt",
                    count(DISTINCT s."sellerProfileId") FILTER (WHERE s.status = 'ACTIVE')::int AS workshops,
                    EXISTS (SELECT 1 FROM marketplace_reputation_case k WHERE k."customerId" = c.id AND k.suspended) AS suspended
               FROM marketplace_reputation_strike s
               JOIN customer c ON c.id = s."customerId"
              WHERE s.target = 'CUSTOMER' AND ${condition}
              GROUP BY c.id
              ORDER BY EXISTS (SELECT 1 FROM marketplace_reputation_case k WHERE k."customerId" = c.id AND k.suspended) DESC, count(s.id) FILTER (WHERE s.status = 'ACTIVE') DESC, max(s."createdAt") DESC
              LIMIT 300`,
            params,
        );
        return rows.map((row: any) => this.customerView(row));
    }

    private customerView(row: { id: number; firstName: string | null; lastName: string | null; emailAddress: string; active: number; total: number; lastStrikeAt: Date | null; workshops?: number; suspended?: boolean }) {
        const level = reputationLevel(row.active);
        return {
            customerId: row.id,
            name: [row.firstName, row.lastName].map(part => part?.trim()).filter(Boolean).join(' ') || row.emailAddress,
            email: row.emailAddress, active: level.active, max: level.max, blocked: customerIsBlocked(level.active, Boolean(row.suspended)), suspended: Boolean(row.suspended),
            total: Number(row.total), lastStrikeAt: row.lastStrikeAt, workshops: Number(row.workshops ?? 0),
        };
    }

    async customerSummary(ctx: RequestContext, customerId: number) {
        const [row] = await this.repo(ctx).query(
            `SELECT c.id, c."firstName", c."lastName", c."emailAddress",
                    count(s.id) FILTER (WHERE s.status = 'ACTIVE')::int AS active, count(s.id)::int AS total, max(s."createdAt") AS "lastStrikeAt",
                    count(DISTINCT s."sellerProfileId") FILTER (WHERE s.status = 'ACTIVE')::int AS workshops,
                    EXISTS (SELECT 1 FROM marketplace_reputation_case k WHERE k."customerId" = c.id AND k.suspended) AS suspended
               FROM customer c
               LEFT JOIN marketplace_reputation_strike s ON s."customerId" = c.id AND s.target = 'CUSTOMER'
              WHERE c.id = $1 GROUP BY c.id`,
            [customerId],
        );
        if (!row) throw new UserInputError('No se encontró el cliente.');
        return this.customerView(row);
    }

    /**
     * Historial de strikes. El superadministrador ve cualquiera; un taller ve los suyos (SELLER) y los que registró a
     * sus clientes (CUSTOMER).
     */
    async strikes(ctx: RequestContext, target: StrikeTarget, filter?: { sellerProfileId?: ID | null; customerId?: ID | null }) {
        const params: unknown[] = [target];
        const conditions = ['s.target = $1'];
        if (this.isSuperadmin(ctx)) {
            if (filter?.sellerProfileId) { params.push(Number(filter.sellerProfileId)); conditions.push(`s."sellerProfileId" = $${params.length}`); }
        } else {
            params.push(await this.ownProfileId(ctx));
            conditions.push(`s."sellerProfileId" = $${params.length}`);
        }
        if (target === 'CUSTOMER' && filter?.customerId) { params.push(Number(filter.customerId)); conditions.push(`s."customerId" = $${params.length}`); }
        return (await this.strikeRows(ctx, conditions.join(' AND '), params)).map(row => this.view(row));
    }

    /**
     * Revisión del 2026-12-04: strikes a clientes que el GAD Cevallos todavía no vio, para el aviso en vivo del dashboard.
     * Con `afterId`, los vigentes posteriores a ese; sin él (primera vez en este navegador), los vigentes de los últimos
     * 7 días. `latestId` es el último strike a un cliente, para que el navegador recuerde hasta dónde avisó.
     */
    async customerStrikeNotices(ctx: RequestContext, afterId?: ID | null) {
        this.assertSuperadmin(ctx);
        const after = afterId != null && /^\d+$/.test(String(afterId)) ? Number(afterId) : null;
        const rows = after === null
            ? await this.strikeRows(ctx, `s.target = 'CUSTOMER' AND s.status = 'ACTIVE' AND s."createdAt" > now() - interval '7 days'`, [])
            : await this.strikeRows(ctx, `s.target = 'CUSTOMER' AND s.status = 'ACTIVE' AND s.id > $1`, [after]);
        const [latest] = await this.repo(ctx).query(`SELECT max(id)::int AS id FROM marketplace_reputation_strike WHERE target = 'CUSTOMER'`) as Array<{ id: number | null }>;
        return { latestId: latest?.id != null ? String(latest.id) : null, strikes: rows.slice(0, 10).map(row => this.view(row)) };
    }

    /**
     * ECOMM-247: strikes del taller del canal activo que su equipo todavía no vio, para el aviso en vivo de su dashboard.
     * Lo lee todo su personal, no solo quien lo administra; con `afterId` funciona como `customerStrikeNotices`.
     */
    async workshopStrikeNotices(ctx: RequestContext, afterId?: ID | null) {
        if (this.isSuperadmin(ctx) || !ctx.userHasAllPermissions([Permission.ReadOrder])) throw new ForbiddenError();
        const profile = await this.sellerProfiles.findByChannel(ctx, ctx.channelId);
        if (!profile) throw new ForbiddenError();
        const after = afterId != null && /^\d+$/.test(String(afterId)) ? Number(afterId) : null;
        const active = await this.strikeRows(ctx, `s.target = 'SELLER' AND s.status = 'ACTIVE' AND s."sellerProfileId" = $1`, [Number(profile.id)]);
        const recent = Date.now() - 7 * 86_400_000;
        const fresh = active.filter(row => (after === null ? new Date(row.createdAt).getTime() > recent : Number(row.id) > after));
        const latestId = active.reduce((max, row) => Math.max(max, Number(row.id)), after ?? 0);
        return { latestId: latestId ? String(latestId) : null, active: active.length, max: MAX_STRIKES, strikes: fresh.slice(0, 10).map(row => this.view(row)) };
    }

    /** Reputación del taller del canal activo, para su dashboard. */
    async myWorkshopReputation(ctx: RequestContext) {
        return this.sellerSummary(ctx, await this.ownProfileId(ctx));
    }

    /** Reputación del cliente con sesión en la tienda: strikes de todos los talleres. */
    async myReputation(ctx: RequestContext) {
        const customerId = await this.currentCustomerId(ctx);
        if (!customerId) return null;
        const rows = await this.strikeRows(ctx, `s.target = 'CUSTOMER' AND s."customerId" = $1`, [customerId]);
        const level = reputationLevel(rows.filter(row => row.status === 'ACTIVE').length);
        const suspended = await this.isSuspended(ctx, customerId);
        return { ...level, blocked: customerIsBlocked(level.active, suspended), suspended, strikes: rows.map(row => this.view(row)) };
    }

    async currentCustomerId(ctx: RequestContext): Promise<number | null> {
        if (!ctx.activeUserId) return null;
        const [row] = await this.repo(ctx).query(`SELECT id FROM customer WHERE "userId" = $1 AND "deletedAt" IS NULL LIMIT 1`, [ctx.activeUserId]);
        return row ? Number(row.id) : null;
    }

    /** Cliente bloqueado: 3 strikes vigentes. Lo usan el inicio de sesión de la tienda y el paso a pagar. */
    async isCustomerBlocked(ctx: RequestContext, customerId: ID): Promise<boolean> {
        return customerIsBlocked(await this.activeCount(ctx, 'CUSTOMER', Number(customerId)), await this.isSuspended(ctx, Number(customerId)));
    }

    /** ECOMM-173: el GAD Cevallos suspendió la cuenta del cliente al decidir un reporte. */
    async isSuspended(ctx: RequestContext, customerId: number): Promise<boolean> {
        const [row] = await this.repo(ctx).query(`SELECT 1 FROM marketplace_reputation_case WHERE "customerId" = $1 AND suspended LIMIT 1`, [customerId]);
        return Boolean(row);
    }

    /** Pedido del taller sobre el que se registra un strike al cliente, con su reputación actual. */
    async orderPreview(ctx: RequestContext, orderCode: string) {
        const profileId = await this.ownProfileId(ctx);
        const order = await this.ownOrder(ctx, orderCode);
        const summary = await this.customerSummary(ctx, order.customerId);
        const [existing] = await this.repo(ctx).query(
            `SELECT 1 FROM marketplace_reputation_strike WHERE target = 'CUSTOMER' AND "orderId" = $1 AND status = 'ACTIVE' LIMIT 1`, [order.id]);
        const [workshopActive] = await this.repo(ctx).query(
            `SELECT 1 FROM marketplace_reputation_strike WHERE target = 'CUSTOMER' AND "sellerProfileId" = $1 AND "customerId" = $2 AND status = 'ACTIVE' LIMIT 1`,
            [profileId, order.customerId]);
        return {
            orderId: order.id, orderCode: order.code, state: order.state, customerId: summary.customerId, customerName: summary.name,
            active: summary.active, max: summary.max, blocked: summary.blocked, alreadyStruck: !!existing, workshopId: profileId,
            workshopStrikeActive: !!workshopActive,
        };
    }

    /** Pedido confirmado de este taller (no el pedido agregado del marketplace), con su cliente. */
    async ownOrder(ctx: RequestContext, orderCode: string): Promise<{ id: number; code: string; state: string; customerId: number }> {
        const code = (orderCode ?? '').trim().toUpperCase();
        if (!code) throw new UserInputError('Escribe el código del pedido.');
        const [order] = await this.repo(ctx).query(
            `SELECT o.id, o.code, o.state, o."customerId" FROM "order" o
              WHERE upper(o.code) = $1 AND o.type <> 'Aggregate' AND o."customerId" IS NOT NULL AND NOT (o.state = ANY($3::text[]))
                AND EXISTS (SELECT 1 FROM order_channels_channel oc WHERE oc."orderId" = o.id AND oc."channelId" = $2)
              LIMIT 1`,
            [code, ctx.channelId, OPEN_CART_STATES],
        );
        if (!order) throw new UserInputError(`No encontramos un pedido ${code} de tu taller con un cliente. Revisa el código.`);
        return { id: Number(order.id), code: order.code, state: order.state, customerId: Number(order.customerId) };
    }

    // ---------- Escritura (en la transacción de la mutación) ----------

    /** El GAD Cevallos registra un strike a un taller. Con el tercero, el taller queda bloqueado. */
    async issueSellerStrike(ctx: RequestContext, input: { sellerProfileId: ID; category: string; reason: string; orderCode?: string | null }) {
        this.assertSuperadmin(ctx);
        if (!isStrikeCategory('SELLER', input.category)) throw new UserInputError('Elige el motivo del strike.');
        const reason = text(input.reason, 'el motivo del strike');
        const profileId = Number(input.sellerProfileId);
        const [profile] = await this.repo(ctx).query(`SELECT id, status, "channelId" AS channel_id FROM seller_profile WHERE id = $1 FOR UPDATE`, [profileId]);
        if (!profile) throw new UserInputError('No se encontró el taller.');
        if (profile.status === SellerProfileStatus.BLOCKED) throw new UserInputError('El taller ya está bloqueado por 3 strikes.');
        if (profile.status !== SellerProfileStatus.ACTIVE && profile.status !== SellerProfileStatus.SUSPENDED) throw new UserInputError('Solo los talleres aprobados reciben strikes.');
        let order: { id: number; code: string } | null = null;
        const code = input.orderCode?.trim().toUpperCase();
        if (code) {
            const [row] = await this.repo(ctx).query(
                `SELECT o.id, o.code FROM "order" o WHERE upper(o.code) = $1 AND o.type <> 'Aggregate'
                    AND EXISTS (SELECT 1 FROM order_channels_channel oc WHERE oc."orderId" = o.id AND oc."channelId" = $2) LIMIT 1`,
                [code, profile.channel_id],
            );
            if (!row) throw new UserInputError(`El pedido ${code} no es de este taller.`);
            order = { id: Number(row.id), code: row.code };
        }
        const active = await this.activeCount(ctx, 'SELLER', profileId);
        if (active >= MAX_STRIKES) throw new UserInputError('El taller ya tiene 3 strikes.');
        const saved = await this.repo(ctx).save(new ReputationStrike({
            target: 'SELLER', sellerProfileId: profileId, customerId: null, orderId: order?.id ?? null, orderCode: order?.code ?? null,
            category: input.category, reason, status: 'ACTIVE', issuedByUserId: ctx.activeUserId ? Number(ctx.activeUserId) : null,
        }));
        if (active + 1 >= MAX_STRIKES) {
            const strikes = await this.repo(ctx).find({ where: { target: 'SELLER', sellerProfileId: profileId, status: 'ACTIVE' }, order: { createdAt: 'ASC', id: 'ASC' } });
            await this.sellerProfiles.blockForStrikes(ctx, profileId, sellerBlockReason(strikes));
        }
        return this.strikeById(ctx, Number(saved.id));
    }

    /** Un taller registra un strike al cliente de uno de sus pedidos. Con el tercero (de cualquier taller), lo bloquea. */
    async issueCustomerStrike(ctx: RequestContext, input: { orderCode: string; category: string; reason: string }) {
        const profileId = await this.ownProfileId(ctx);
        if (!isStrikeCategory('CUSTOMER', input.category)) throw new UserInputError('Elige el motivo del strike.');
        const reason = text(input.reason, 'el motivo del strike');
        const order = await this.ownOrder(ctx, input.orderCode);
        return this.strikeById(ctx, await this.createCustomerStrike(ctx, profileId, order, input.category, reason));
    }

    /**
     * ECOMM-176: un taller tiene como máximo un strike vigente por cliente, sea de un reporte o registrado en Reputación.
     * Así un solo taller no bloquea a un cliente (hacen falta strikes de varios talleres o la decisión del GAD Cevallos).
     */
    async assertNoActiveStrikeFromWorkshop(ctx: RequestContext, profileId: number, customerId: number) {
        const [active] = await this.repo(ctx).query(
            `SELECT 1 FROM marketplace_reputation_strike WHERE target = 'CUSTOMER' AND "sellerProfileId" = $1 AND "customerId" = $2 AND status = 'ACTIVE' LIMIT 1`,
            [profileId, customerId]);
        if (active) throw new UserInputError(WORKSHOP_STRIKE_ACTIVE);
    }

    /**
     * Registra el strike de un taller al cliente de su pedido y, con el tercero, cierra sus sesiones. Quien llama ya
     * comprobó que el pedido es del taller y validó el motivo. Devuelve el id del strike.
     */
    async createCustomerStrike(ctx: RequestContext, profileId: number, order: { id: number; code: string; customerId: number }, category: string, reason: string): Promise<number> {
        // El bloqueo de la fila del cliente ordena los strikes simultáneos de varios talleres: nunca pasan de 3.
        await this.repo(ctx).query(`SELECT id FROM customer WHERE id = $1 FOR UPDATE`, [order.customerId]);
        const active = await this.activeCount(ctx, 'CUSTOMER', order.customerId);
        if (active >= MAX_STRIKES) throw new UserInputError('Este cliente ya tiene 3 strikes y su cuenta está bloqueada.');
        await this.assertNoActiveStrikeFromWorkshop(ctx, profileId, order.customerId);
        let saved: ReputationStrike;
        try {
            saved = await this.repo(ctx).save(new ReputationStrike({
                target: 'CUSTOMER', sellerProfileId: profileId, customerId: order.customerId, orderId: order.id, orderCode: order.code,
                category, reason, status: 'ACTIVE', issuedByUserId: ctx.activeUserId ? Number(ctx.activeUserId) : null,
            }));
        } catch (error) {
            if ((error as { code?: string })?.code === UNIQUE_VIOLATION || (error as { driverError?: { code?: string } })?.driverError?.code === UNIQUE_VIOLATION) {
                throw new UserInputError(`El pedido ${order.code} ya tiene un strike. Un pedido admite uno solo.`);
            }
            throw error;
        }
        if (active + 1 >= MAX_STRIKES) await this.revokeCustomerSessions(ctx, order.customerId);
        return Number(saved.id);
    }

    async revokeCustomerSessions(ctx: RequestContext, customerId: number) {
        const users: User[] = await this.connection.getRepository(ctx, User).query(
            `SELECT u.* FROM "user" u JOIN customer c ON c."userId" = u.id WHERE c.id = $1`, [customerId]);
        for (const user of users) await this.sessions.deleteSessionsByUser(ctx, user);
    }

    /**
     * Anula un strike registrado por error. El taller solo anula los que puso a sus clientes; el superadministrador,
     * cualquiera. Con el destinatario bloqueado no se anula uno suelto: se decide con «Restituir acceso».
     */
    async annulStrike(ctx: RequestContext, id: ID, reasonInput: string) {
        const reason = text(reasonInput, 'por qué anulas el strike');
        const strike = await this.repo(ctx).findOne({ where: { id: Number(id) } });
        if (!strike) throw new UserInputError('No se encontró el strike.');
        if (!this.isSuperadmin(ctx)) {
            const profileId = await this.ownProfileId(ctx);
            if (strike.target !== 'CUSTOMER' || strike.sellerProfileId !== profileId) throw new ForbiddenError();
        }
        if (strike.status !== 'ACTIVE') throw new UserInputError('Este strike ya no está vigente.');
        if (strike.target === 'CUSTOMER') {
            await this.repo(ctx).query(`SELECT id FROM customer WHERE id = $1 FOR UPDATE`, [strike.customerId]);
            if (await this.isCustomerBlocked(ctx, Number(strike.customerId))) {
                throw new UserInputError(this.isSuperadmin(ctx)
                    ? 'El cliente está bloqueado: usa «Restituir acceso» para decidir su caso.'
                    : 'El cliente está bloqueado por 3 strikes: solo el GAD Cevallos puede revisar su caso.');
            }
        } else {
            const [profile] = await this.repo(ctx).query(`SELECT status FROM seller_profile WHERE id = $1 FOR UPDATE`, [strike.sellerProfileId]);
            if (profile?.status === SellerProfileStatus.BLOCKED) throw new UserInputError('El taller está bloqueado: usa «Restituir acceso» para decidir su caso.');
        }
        await this.close(ctx, [Number(strike.id)], 'ANNULLED', reason);
        return this.strikeById(ctx, Number(strike.id));
    }

    /** El GAD Cevallos restituye el acceso de un taller bloqueado: sus strikes quedan resueltos y vuelve a estar activo. */
    async restoreSeller(ctx: RequestContext, sellerProfileId: ID, noteInput: string) {
        this.assertSuperadmin(ctx);
        const note = text(noteInput, 'la decisión del GAD Cevallos');
        const profileId = Number(sellerProfileId);
        const [profile] = await this.repo(ctx).query(`SELECT status FROM seller_profile WHERE id = $1 FOR UPDATE`, [profileId]);
        if (!profile) throw new UserInputError('No se encontró el taller.');
        if (profile.status !== SellerProfileStatus.BLOCKED) throw new UserInputError('Este taller no está bloqueado por strikes.');
        const active = await this.repo(ctx).find({ where: { target: 'SELLER', sellerProfileId: profileId, status: 'ACTIVE' } });
        await this.close(ctx, active.map(strike => Number(strike.id)), 'RESOLVED', note);
        await this.sellerProfiles.restoreFromBlock(ctx, profileId);
        return this.sellerSummary(ctx, profileId);
    }

    /** El GAD Cevallos restituye la cuenta de un cliente bloqueado: sus strikes quedan resueltos. */
    async restoreCustomer(ctx: RequestContext, customerId: ID, noteInput: string) {
        this.assertSuperadmin(ctx);
        const note = text(noteInput, 'la decisión del GAD Cevallos');
        const id = Number(customerId);
        await this.repo(ctx).query(`SELECT id FROM customer WHERE id = $1 FOR UPDATE`, [id]);
        const active = await this.repo(ctx).find({ where: { target: 'CUSTOMER', customerId: id, status: 'ACTIVE' } });
        const suspended = await this.isSuspended(ctx, id);
        if (active.length < MAX_STRIKES && !suspended) throw new UserInputError('Este cliente no está bloqueado por strikes ni suspendido.');
        await this.close(ctx, active.map(strike => Number(strike.id)), 'RESOLVED', note);
        // ECOMM-173: «Restituir acceso» también levanta la suspensión que decidió el GAD Cevallos en un reporte.
        await this.repo(ctx).query(`UPDATE marketplace_reputation_case SET suspended = false, "updatedAt" = now() WHERE "customerId" = $1 AND suspended`, [id]);
        return this.customerSummary(ctx, id);
    }

    async close(ctx: RequestContext, ids: number[], status: Exclude<StrikeStatus, 'ACTIVE'>, reason: string) {
        if (!ids.length) return;
        await this.repo(ctx).query(
            `UPDATE marketplace_reputation_strike SET status = $1, "closedAt" = now(), "closedReason" = $2, "closedByUserId" = $3, "updatedAt" = now()
              WHERE id = ANY($4::int[]) AND status = 'ACTIVE'`,
            [status, reason, ctx.activeUserId ? Number(ctx.activeUserId) : null, ids],
        );
    }

    async strikeById(ctx: RequestContext, id: number) {
        const [row] = await this.strikeRows(ctx, 's.id = $1', [id]);
        return this.view(row);
    }
}
