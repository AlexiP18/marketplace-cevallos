import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Auditoría P1 y P4 (ECOMM-129):
 * - reservas por pedido principal (checkout, PayPal, comprobantes y cierre de carritos filtran por `aggregateOrderId`);
 * - movimientos de stock por ubicación y fecha, en el orden del kardex.
 */
export class PerformanceIndexes1791778700000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "marketplace_reservation_aggregate_idx" ON "marketplace_reservation" ("aggregateOrderId", "status")`);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "stock_movement_location_created_idx" ON "stock_movement" ("stockLocationId", "createdAt" DESC, "id" DESC)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX IF EXISTS "stock_movement_location_created_idx"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "marketplace_reservation_aggregate_idx"`);
    }
}
