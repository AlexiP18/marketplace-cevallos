import { MigrationInterface, QueryRunner } from 'typeorm';

const STATES = `'EN_RECEPCION', 'EN_PERCHA', 'ALISTADO', 'DESPACHADO', 'CUARENTENA', 'DANADO', 'IMPAR', 'PERDIDO', 'ANULADO'`;

/**
 * ECOMM-201: control de pares. La zona de recepción admite también la de cuarentena (una de cada tipo por almacén), los
 * estados del par quedan restringidos por CHECK y se agregan los conteos cíclicos por percha con sus lecturas.
 * No modifica filas existentes: las zonas actuales quedan como RECEPCION.
 */
export class WarehousePairControl1791780600000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        const stamps = `"createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now()`;
        await queryRunner.query(`ALTER TABLE "warehouse_reception_area" ADD COLUMN "kind" varchar(16) NOT NULL DEFAULT 'RECEPCION' CONSTRAINT "warehouse_reception_area_kind_check" CHECK ("kind" IN ('RECEPCION', 'CUARENTENA'))`);
        await queryRunner.query(`ALTER TABLE "warehouse_reception_area" DROP CONSTRAINT "warehouse_reception_area_channel_unique"`);
        await queryRunner.query(`ALTER TABLE "warehouse_reception_area" ADD CONSTRAINT "warehouse_reception_area_channel_kind_unique" UNIQUE ("channelId", "kind")`);
        await queryRunner.query(`ALTER TABLE "warehouse_pair" ADD CONSTRAINT "warehouse_pair_state_check" CHECK ("state" IN (${STATES}))`);
        await queryRunner.query(`CREATE TABLE "warehouse_count" ("id" SERIAL PRIMARY KEY, ${stamps}, "channelId" integer NOT NULL, "shelfId" integer NOT NULL, "stockLocationId" integer NOT NULL,
            "state" varchar(12) NOT NULL DEFAULT 'ABIERTO' CHECK ("state" IN ('ABIERTO', 'APLICADO', 'ANULADO')), "openedByUserId" integer NOT NULL, "closedByUserId" integer,
            "closedAt" TIMESTAMP, "result" jsonb,
            CONSTRAINT "warehouse_count_channel_fkey" FOREIGN KEY ("channelId") REFERENCES "channel"("id") ON DELETE RESTRICT,
            CONSTRAINT "warehouse_count_shelf_fkey" FOREIGN KEY ("shelfId") REFERENCES "warehouse_shelf"("id") ON DELETE RESTRICT,
            CONSTRAINT "warehouse_count_location_fkey" FOREIGN KEY ("stockLocationId") REFERENCES "stock_location"("id") ON DELETE RESTRICT)`);
        await queryRunner.query(`CREATE UNIQUE INDEX "warehouse_count_open_shelf_unique" ON "warehouse_count" ("shelfId") WHERE "state" = 'ABIERTO'`);
        await queryRunner.query(`CREATE INDEX "warehouse_count_channel_idx" ON "warehouse_count" ("channelId", "id")`);
        await queryRunner.query(`CREATE TABLE "warehouse_count_scan" ("id" SERIAL PRIMARY KEY, ${stamps}, "countId" integer NOT NULL, "labelCodeId" integer NOT NULL, "actorUserId" integer NOT NULL,
            CONSTRAINT "warehouse_count_scan_label_unique" UNIQUE ("countId", "labelCodeId"),
            CONSTRAINT "warehouse_count_scan_count_fkey" FOREIGN KEY ("countId") REFERENCES "warehouse_count"("id") ON DELETE RESTRICT,
            CONSTRAINT "warehouse_count_scan_label_fkey" FOREIGN KEY ("labelCodeId") REFERENCES "label_code"("id") ON DELETE RESTRICT)`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "warehouse_count_scan"`);
        await queryRunner.query(`DROP TABLE "warehouse_count"`);
        await queryRunner.query(`ALTER TABLE "warehouse_pair" DROP CONSTRAINT "warehouse_pair_state_check"`);
        await queryRunner.query(`DELETE FROM "warehouse_reception_area" WHERE "kind" = 'CUARENTENA'`);
        await queryRunner.query(`ALTER TABLE "warehouse_reception_area" DROP CONSTRAINT "warehouse_reception_area_channel_kind_unique"`);
        await queryRunner.query(`ALTER TABLE "warehouse_reception_area" ADD CONSTRAINT "warehouse_reception_area_channel_unique" UNIQUE ("channelId")`);
        await queryRunner.query(`ALTER TABLE "warehouse_reception_area" DROP COLUMN "kind"`);
    }
}
