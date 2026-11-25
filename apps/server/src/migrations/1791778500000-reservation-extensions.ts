import { MigrationInterface, QueryRunner } from 'typeorm';

/** ECOMM-127: registro de las extensiones del plazo de pago acordadas entre el taller y el comprador. */
export class ReservationExtensions1791778500000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "marketplace_reservation" ADD COLUMN IF NOT EXISTS "extensions" jsonb NOT NULL DEFAULT '[]'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "marketplace_reservation" DROP COLUMN IF EXISTS "extensions"`);
    }
}
