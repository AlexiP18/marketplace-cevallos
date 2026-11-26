import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ECOMM-138: envíos.
 * - Transportistas con tipo (operadora de courier, cooperativa de bus o entrega propia) y logo. Se clasifica la lista
 *   base sembrada por ECOMM-118 y las copias de los almacenes toman el tipo de su transportista base.
 * - Turnos del envío comunitario (rotación entre almacenes adscritos).
 * - Origen en Tungurahua: los almacenes con otra provincia o un cantón que no es de Tungurahua pasan a Cevallos.
 * `down()` quita las columnas y la tabla; no recupera el origen anterior.
 */
export class ShippingCarriersRotation1791779100000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "shipping_carrier" ADD COLUMN "kind" character varying(20) NOT NULL DEFAULT 'COURIER'`);
        await queryRunner.query(`ALTER TABLE "shipping_carrier" ADD COLUMN "logoId" integer`);
        await queryRunner.query(`ALTER TABLE "shipping_carrier" ADD CONSTRAINT "FK_shipping_carrier_logo" FOREIGN KEY ("logoId") REFERENCES "asset"("id") ON DELETE SET NULL`);
        await queryRunner.query(`ALTER TABLE "shipping_carrier" ADD CONSTRAINT "CHK_shipping_carrier_kind" CHECK ("kind" IN ('COURIER', 'BUS', 'OWN_DELIVERY'))`);
        await queryRunner.query(`UPDATE "shipping_carrier" SET "kind" = 'BUS' WHERE "channelId" IS NULL AND "name" = 'Encomienda en cooperativa de bus'`);
        await queryRunner.query(`UPDATE "shipping_carrier" SET "kind" = 'OWN_DELIVERY' WHERE "channelId" IS NULL AND "name" = 'Entrega propia del taller'`);
        await queryRunner.query(`UPDATE "shipping_carrier" own SET "kind" = base."kind" FROM "shipping_carrier" base WHERE own."baseCarrierId" = base."id"`);

        await queryRunner.query(`CREATE TABLE "community_shipping_turn" (
            "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
            "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
            "id" SERIAL NOT NULL,
            "round" integer NOT NULL,
            "channelId" integer NOT NULL,
            "aggregateOrderId" integer NOT NULL,
            CONSTRAINT "PK_community_shipping_turn" PRIMARY KEY ("id"),
            CONSTRAINT "FK_community_shipping_turn_channel" FOREIGN KEY ("channelId") REFERENCES "channel"("id") ON DELETE CASCADE
        )`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_community_shipping_turn_order" ON "community_shipping_turn" ("aggregateOrderId")`);
        await queryRunner.query(`CREATE INDEX "IDX_community_shipping_turn_round" ON "community_shipping_turn" ("round")`);

        await queryRunner.query(`UPDATE "warehouse_shipping_settings" SET "originProvince" = 'Tungurahua',
            "originCanton" = CASE WHEN "originCanton" IN ('Ambato', 'Baños de Agua Santa', 'Cevallos', 'Mocha', 'Patate', 'Quero', 'San Pedro de Pelileo', 'Santiago de Píllaro', 'Tisaleo') THEN "originCanton" ELSE 'Cevallos' END
            WHERE "originProvince" <> 'Tungurahua' OR "originCanton" NOT IN ('Ambato', 'Baños de Agua Santa', 'Cevallos', 'Mocha', 'Patate', 'Quero', 'San Pedro de Pelileo', 'Santiago de Píllaro', 'Tisaleo')`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "community_shipping_turn"`);
        await queryRunner.query(`ALTER TABLE "shipping_carrier" DROP CONSTRAINT "CHK_shipping_carrier_kind"`);
        await queryRunner.query(`ALTER TABLE "shipping_carrier" DROP CONSTRAINT "FK_shipping_carrier_logo"`);
        await queryRunner.query(`ALTER TABLE "shipping_carrier" DROP COLUMN "logoId"`);
        await queryRunner.query(`ALTER TABLE "shipping_carrier" DROP COLUMN "kind"`);
    }
}
