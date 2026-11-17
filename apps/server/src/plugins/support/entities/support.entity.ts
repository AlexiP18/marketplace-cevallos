import { DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity } from 'typeorm';
import type { SupportAudience } from '../support-rules';

/** Pregunta frecuente de la tienda (compradores) o del dashboard (talleres), ECOMM-85. */
@Entity('support_faq')
export class SupportFaq extends VendureEntity {
    constructor(input?: DeepPartial<SupportFaq>) { super(input); }

    @Column({ type: 'varchar', length: 10 }) audience: SupportAudience;
    @Column({ type: 'varchar', length: 60, default: 'General' }) category: string;
    @Column({ type: 'varchar', length: 200 }) question: string;
    @Column({ type: 'text' }) answer: string;
    @Column({ type: 'int', default: 0 }) position: number;
    @Column({ type: 'boolean', default: true }) published: boolean;
}

/** Contactos de soporte técnico de la plataforma: una sola fila (id 1), ECOMM-85. */
@Entity('support_contact')
export class SupportContact extends VendureEntity {
    constructor(input?: DeepPartial<SupportContact>) { super(input); }

    @Column({ type: 'varchar', length: 120, nullable: true }) email: string | null;
    @Column({ type: 'varchar', length: 20, nullable: true }) phone: string | null;
    @Column({ type: 'varchar', length: 20, nullable: true }) whatsapp: string | null;
    @Column({ type: 'varchar', length: 200, nullable: true }) hours: string | null;
}
