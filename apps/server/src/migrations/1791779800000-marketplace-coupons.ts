import { MigrationInterface, QueryRunner } from 'typeorm';

/** ECOMM-157: cupones de descuento de cada taller, sobre promociones de Vendure. */
export class MarketplaceCoupons1791779800000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "marketplace_coupon" (
            "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
            "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
            "id" SERIAL NOT NULL,
            "promotionId" integer NOT NULL,
            "sellerProfileId" integer NOT NULL,
            "channelId" integer NOT NULL,
            CONSTRAINT "PK_marketplace_coupon" PRIMARY KEY ("id"),
            CONSTRAINT "UQ_marketplace_coupon_promotion" UNIQUE ("promotionId"),
            CONSTRAINT "FK_marketplace_coupon_promotion" FOREIGN KEY ("promotionId") REFERENCES "promotion"("id") ON DELETE CASCADE,
            CONSTRAINT "FK_marketplace_coupon_profile" FOREIGN KEY ("sellerProfileId") REFERENCES "seller_profile"("id") ON DELETE CASCADE,
            CONSTRAINT "FK_marketplace_coupon_channel" FOREIGN KEY ("channelId") REFERENCES "channel"("id") ON DELETE CASCADE
        )`);
        await queryRunner.query(`CREATE INDEX "IDX_marketplace_coupon_channel" ON "marketplace_coupon" ("channelId")`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "marketplace_coupon"`);
    }
}
