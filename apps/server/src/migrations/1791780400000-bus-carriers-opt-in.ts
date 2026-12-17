import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ECOMM-198: una cooperativa de bus nueva queda apagada en cada almacén hasta que el almacén la habilite. Antes, un
 * almacén sin preferencia la ofrecía por defecto. Para no cambiar lo que hoy se ofrece en el checkout, cada almacén
 * recibe una preferencia «ofrecida» para las cooperativas activas que ya ofrecía de forma implícita.
 */
export class BusCarriersOptIn1791780400000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            INSERT INTO "shipping_carrier" ("channelId", "baseCarrierId", "kind", "name", "service", "active", "rates", "position")
            SELECT sp."channelId", base.id, base.kind, base.name, base.service, true, '[]'::jsonb, base.position
              FROM "seller_profile" sp
              CROSS JOIN "shipping_carrier" base
             WHERE sp."channelId" IS NOT NULL AND base."channelId" IS NULL AND base.kind = 'BUS' AND base.active
               AND NOT EXISTS (SELECT 1 FROM "shipping_carrier" pref
                                WHERE pref."channelId" = sp."channelId" AND pref."baseCarrierId" = base.id)`);
    }

    async down(): Promise<void> {
        // Las preferencias creadas equivalen al comportamiento anterior (ofrecida por defecto): no hace falta borrarlas.
    }
}
