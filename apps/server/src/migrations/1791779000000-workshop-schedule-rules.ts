import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ECOMM-139: horario de atención por días. Los talleres que ya escribieron su horario lo conservan como texto hasta que
 * lo editen con el selector de días.
 */
export class WorkshopScheduleRules1791779000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "workshop_storefront" ADD COLUMN IF NOT EXISTS "scheduleRules" jsonb`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "workshop_storefront" DROP COLUMN IF EXISTS "scheduleRules"`);
    }
}
