import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ECOMM-195:
 * - Paleta de colores del taller: los colores propios guardan su código HEX en `workshop_catalog_value`.
 * - Bienvenida del almacenista: fecha en que el dueño del almacén cerró la guía de inicio. Los talleres cuyo dueño ya
 *   inició sesión antes de este cambio no son nuevos: se marcan como vistos para que no les aparezca.
 */
export class WorkshopColorsAndWelcome1791780300000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "workshop_catalog_value" ADD "colorCode" character varying(7)`);
        await queryRunner.query(`ALTER TABLE "seller_profile" ADD "welcomeCompletedAt" TIMESTAMP`);
        await queryRunner.query(`
            UPDATE "seller_profile" sp SET "welcomeCompletedAt" = now()
              FROM "administrator" a JOIN "user" u ON u.id = a."userId"
             WHERE a.id = sp."administratorId" AND u."lastLogin" IS NOT NULL`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "seller_profile" DROP COLUMN "welcomeCompletedAt"`);
        await queryRunner.query(`ALTER TABLE "workshop_catalog_value" DROP COLUMN "colorCode"`);
    }
}
