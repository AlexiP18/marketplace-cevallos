import { MigrationInterface, QueryRunner } from 'typeorm';

/** ECOMM-144: los avisos del almacén pueden enlazar un pedido (compra nueva, comprobante por revisar, pago confirmado). */
export class WarehouseOrderNotices1791779300000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "shipping_notification" ADD COLUMN "orderId" integer`);
        await queryRunner.query(`ALTER TABLE "shipping_notification" ADD CONSTRAINT "FK_shipping_notification_order" FOREIGN KEY ("orderId") REFERENCES "order"("id") ON DELETE CASCADE`);
        await queryRunner.query(`CREATE INDEX "IDX_shipping_notification_order" ON "shipping_notification" ("channelId", "kind", "orderId")`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "IDX_shipping_notification_order"`);
        await queryRunner.query(`ALTER TABLE "shipping_notification" DROP CONSTRAINT "FK_shipping_notification_order"`);
        await queryRunner.query(`ALTER TABLE "shipping_notification" DROP COLUMN "orderId"`);
    }
}
