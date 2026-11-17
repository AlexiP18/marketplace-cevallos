import { Injectable } from '@nestjs/common';
import { ForbiddenError, ID, Permission, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';
import { SupportContact, SupportFaq } from '../entities/support.entity';
import { hasSupportContact, SUPPORT_AUDIENCES, SUPPORT_LIMITS, SupportAudience, validateContactInput, validateFaqInput } from '../support-rules';

const CONTACT_ID = 1;
const FAQ_NOT_FOUND = 'La pregunta ya no existe. Recarga la página.';

/**
 * Ayuda y soporte (ECOMM-85): la tienda y el dashboard leen las preguntas publicadas y los contactos; solo el
 * superadministrador los modifica.
 */
@Injectable()
export class SupportService {
    constructor(private connection: TransactionalConnection) {}

    private faqs(ctx: RequestContext) { return this.connection.getRepository(ctx, SupportFaq); }

    private assertSuperadmin(ctx: RequestContext) {
        if (!ctx.userHasAllPermissions([Permission.SuperAdmin])) throw new ForbiddenError();
    }

    private audience(value: unknown): SupportAudience {
        if (!SUPPORT_AUDIENCES.includes(value as SupportAudience)) throw new UserInputError('Público de ayuda inválido.');
        return value as SupportAudience;
    }

    /** Preguntas publicadas de un público, en el orden que definió el superadministrador. */
    async publishedFaqs(ctx: RequestContext, audience: unknown) {
        return this.faqs(ctx).find({ where: { audience: this.audience(audience), published: true }, order: { position: 'ASC', id: 'ASC' } });
    }

    /** Todas las preguntas (también las ocultas), para editarlas. */
    async allFaqs(ctx: RequestContext) {
        this.assertSuperadmin(ctx);
        return this.faqs(ctx).find({ order: { audience: 'ASC', position: 'ASC', id: 'ASC' } });
    }

    async createFaq(ctx: RequestContext, input: Record<string, unknown>) {
        this.assertSuperadmin(ctx);
        const { value, error } = validateFaqInput(input);
        if (!value) throw new UserInputError(error!);
        if (await this.faqs(ctx).count() >= SUPPORT_LIMITS.faqsMax) throw new UserInputError(`Se admiten hasta ${SUPPORT_LIMITS.faqsMax} preguntas.`);
        const last = await this.faqs(ctx).findOne({ where: { audience: value.audience }, order: { position: 'DESC' } });
        return this.faqs(ctx).save(new SupportFaq({ ...value, position: (last?.position ?? 0) + 10 }));
    }

    async updateFaq(ctx: RequestContext, id: ID, input: Record<string, unknown>) {
        this.assertSuperadmin(ctx);
        const faq = await this.faqs(ctx).findOne({ where: { id } });
        if (!faq) throw new UserInputError(FAQ_NOT_FOUND);
        const { value, error } = validateFaqInput(input);
        if (!value) throw new UserInputError(error!);
        if (value.audience !== faq.audience) {
            const last = await this.faqs(ctx).findOne({ where: { audience: value.audience }, order: { position: 'DESC' } });
            faq.position = (last?.position ?? 0) + 10;
        }
        Object.assign(faq, value);
        return this.faqs(ctx).save(faq);
    }

    async deleteFaq(ctx: RequestContext, id: ID) {
        this.assertSuperadmin(ctx);
        const faq = await this.faqs(ctx).findOne({ where: { id } });
        if (!faq) throw new UserInputError(FAQ_NOT_FOUND);
        await this.faqs(ctx).remove(faq);
        return true;
    }

    /** Sube o baja una pregunta un lugar dentro de su público y renumera las posiciones de 10 en 10. */
    async moveFaq(ctx: RequestContext, id: ID, direction: 'UP' | 'DOWN') {
        this.assertSuperadmin(ctx);
        const faq = await this.faqs(ctx).findOne({ where: { id } });
        if (!faq) throw new UserInputError(FAQ_NOT_FOUND);
        const siblings = await this.faqs(ctx).find({ where: { audience: faq.audience }, order: { position: 'ASC', id: 'ASC' } });
        const index = siblings.findIndex(item => String(item.id) === String(faq.id));
        const other = direction === 'UP' ? index - 1 : index + 1;
        if (index < 0 || !siblings[other]) return siblings;
        [siblings[index], siblings[other]] = [siblings[other], siblings[index]];
        siblings.forEach((item, position) => { item.position = (position + 1) * 10; });
        return this.faqs(ctx).save(siblings);
    }

    async contact(ctx: RequestContext) {
        return (await this.connection.getRepository(ctx, SupportContact).findOne({ where: { id: CONTACT_ID } })) ?? null;
    }

    /** Contacto público: null si no hay correo, teléfono ni WhatsApp. */
    async publicContact(ctx: RequestContext) {
        const contact = await this.contact(ctx);
        return hasSupportContact(contact) ? contact : null;
    }

    async updateContact(ctx: RequestContext, input: Record<string, unknown>) {
        this.assertSuperadmin(ctx);
        const { value, error } = validateContactInput(input);
        if (!value) throw new UserInputError(error!);
        const repository = this.connection.getRepository(ctx, SupportContact);
        const contact = (await repository.findOne({ where: { id: CONTACT_ID } })) ?? new SupportContact({ id: CONTACT_ID });
        Object.assign(contact, value);
        return repository.save(contact);
    }
}
