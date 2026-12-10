import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ECOMM-200: pares serializados, ingresos, historial inmutable, zona de recepción y código escaneable de percha.
 * Solo agrega tablas y una columna con valor por defecto: no modifica filas existentes salvo dar un código a cada percha.
 */
export class WarehousePairs1791780500000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        const stamps = `"createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now()`;
        await queryRunner.query(`ALTER TABLE "warehouse_shelf" ADD COLUMN "scanCode" varchar(42) NOT NULL DEFAULT ('SBS1:' || gen_random_uuid())`);
        await queryRunner.query(`CREATE UNIQUE INDEX "warehouse_shelf_scan_code_unique" ON "warehouse_shelf" ("scanCode")`);
        await queryRunner.query(`CREATE TABLE "warehouse_reception_area" ("id" SERIAL PRIMARY KEY, ${stamps}, "channelId" integer NOT NULL, "stockLocationId" integer NOT NULL,
            CONSTRAINT "warehouse_reception_area_channel_unique" UNIQUE ("channelId"), CONSTRAINT "warehouse_reception_area_location_unique" UNIQUE ("stockLocationId"),
            CONSTRAINT "warehouse_reception_area_channel_fkey" FOREIGN KEY ("channelId") REFERENCES "channel"("id") ON DELETE RESTRICT,
            CONSTRAINT "warehouse_reception_area_location_fkey" FOREIGN KEY ("stockLocationId") REFERENCES "stock_location"("id") ON DELETE RESTRICT)`);
        await queryRunner.query(`CREATE TABLE "warehouse_receipt" ("id" SERIAL PRIMARY KEY, ${stamps}, "channelId" integer NOT NULL, "idempotencyKey" varchar(100) NOT NULL,
            "kind" varchar(16) NOT NULL CHECK ("kind" IN ('INGRESO', 'SERIALIZACION')), "productVariantId" integer NOT NULL, "quantity" integer NOT NULL CHECK ("quantity" > 0),
            "labelBatchId" uuid NOT NULL, "stockLocationId" integer NOT NULL, "actorUserId" integer NOT NULL, "reason" varchar(500) NOT NULL,
            CONSTRAINT "warehouse_receipt_key_unique" UNIQUE ("channelId", "idempotencyKey"), CONSTRAINT "warehouse_receipt_label_batch_unique" UNIQUE ("labelBatchId"),
            CONSTRAINT "warehouse_receipt_channel_fkey" FOREIGN KEY ("channelId") REFERENCES "channel"("id") ON DELETE RESTRICT,
            CONSTRAINT "warehouse_receipt_variant_fkey" FOREIGN KEY ("productVariantId") REFERENCES "product_variant"("id") ON DELETE RESTRICT,
            CONSTRAINT "warehouse_receipt_location_fkey" FOREIGN KEY ("stockLocationId") REFERENCES "stock_location"("id") ON DELETE RESTRICT)`);
        await queryRunner.query(`CREATE INDEX "warehouse_receipt_variant_idx" ON "warehouse_receipt" ("productVariantId")`);
        await queryRunner.query(`CREATE TABLE "warehouse_pair" ("id" SERIAL PRIMARY KEY, ${stamps}, "channelId" integer NOT NULL, "productVariantId" integer NOT NULL, "labelCodeId" integer NOT NULL,
            "receiptId" integer NOT NULL, "state" varchar(24) NOT NULL, "stockLocationId" integer, "orderLineId" integer,
            CONSTRAINT "warehouse_pair_label_unique" UNIQUE ("labelCodeId"),
            CONSTRAINT "warehouse_pair_channel_fkey" FOREIGN KEY ("channelId") REFERENCES "channel"("id") ON DELETE RESTRICT,
            CONSTRAINT "warehouse_pair_variant_fkey" FOREIGN KEY ("productVariantId") REFERENCES "product_variant"("id") ON DELETE RESTRICT,
            CONSTRAINT "warehouse_pair_label_fkey" FOREIGN KEY ("labelCodeId") REFERENCES "label_code"("id") ON DELETE RESTRICT,
            CONSTRAINT "warehouse_pair_receipt_fkey" FOREIGN KEY ("receiptId") REFERENCES "warehouse_receipt"("id") ON DELETE RESTRICT,
            CONSTRAINT "warehouse_pair_location_fkey" FOREIGN KEY ("stockLocationId") REFERENCES "stock_location"("id") ON DELETE RESTRICT,
            CONSTRAINT "warehouse_pair_line_fkey" FOREIGN KEY ("orderLineId") REFERENCES "order_line"("id") ON DELETE RESTRICT)`);
        await queryRunner.query(`CREATE INDEX "warehouse_pair_variant_state_idx" ON "warehouse_pair" ("channelId", "productVariantId", "state")`);
        await queryRunner.query(`CREATE INDEX "warehouse_pair_location_state_idx" ON "warehouse_pair" ("stockLocationId", "state")`);
        await queryRunner.query(`CREATE TABLE "warehouse_pair_event" ("id" SERIAL PRIMARY KEY, ${stamps}, "channelId" integer NOT NULL, "labelCodeId" integer NOT NULL, "pairId" integer,
            "type" varchar(24) NOT NULL, "fromState" varchar(24), "toState" varchar(24), "stockLocationId" integer, "orderLineId" integer, "actorUserId" integer NOT NULL,
            "requestKey" varchar(100), "stockMovementId" integer, "note" varchar(500) NOT NULL DEFAULT '',
            CONSTRAINT "warehouse_pair_event_channel_fkey" FOREIGN KEY ("channelId") REFERENCES "channel"("id") ON DELETE RESTRICT,
            CONSTRAINT "warehouse_pair_event_label_fkey" FOREIGN KEY ("labelCodeId") REFERENCES "label_code"("id") ON DELETE RESTRICT,
            CONSTRAINT "warehouse_pair_event_pair_fkey" FOREIGN KEY ("pairId") REFERENCES "warehouse_pair"("id") ON DELETE RESTRICT,
            CONSTRAINT "warehouse_pair_event_movement_fkey" FOREIGN KEY ("stockMovementId") REFERENCES "stock_movement"("id") ON DELETE RESTRICT)`);
        await queryRunner.query(`CREATE INDEX "warehouse_pair_event_label_idx" ON "warehouse_pair_event" ("labelCodeId")`);
        await queryRunner.query(`CREATE UNIQUE INDEX "warehouse_pair_event_request_unique" ON "warehouse_pair_event" ("channelId", "requestKey") WHERE "requestKey" IS NOT NULL`);
        await queryRunner.query(`CREATE FUNCTION prevent_warehouse_pair_event_change() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'El historial de los pares es inmutable; registra un nuevo evento.'; END; $$ LANGUAGE plpgsql`);
        await queryRunner.query(`CREATE TRIGGER warehouse_pair_event_immutable BEFORE UPDATE OR DELETE ON "warehouse_pair_event" FOR EACH ROW EXECUTE FUNCTION prevent_warehouse_pair_event_change()`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TRIGGER warehouse_pair_event_immutable ON "warehouse_pair_event"`);
        await queryRunner.query(`DROP FUNCTION prevent_warehouse_pair_event_change()`);
        await queryRunner.query(`DROP TABLE "warehouse_pair_event"`);
        await queryRunner.query(`DROP TABLE "warehouse_pair"`);
        await queryRunner.query(`DROP TABLE "warehouse_receipt"`);
        await queryRunner.query(`DROP TABLE "warehouse_reception_area"`);
        await queryRunner.query(`DROP INDEX "warehouse_shelf_scan_code_unique"`);
        await queryRunner.query(`ALTER TABLE "warehouse_shelf" DROP COLUMN "scanCode"`);
    }
}
