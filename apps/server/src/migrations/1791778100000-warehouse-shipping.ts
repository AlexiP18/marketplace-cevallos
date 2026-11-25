import { MigrationInterface, QueryRunner } from 'typeorm';

import { BASE_CARRIERS } from '../plugins/shipping/base-carriers';

/**
 * ECOMM-118: envíos por almacén.
 * - Transportistas (lista base y de cada almacén) y ajustes de envío del almacén.
 * - Peso por par del producto (opcional) y elecciones de envío del pedido.
 * - Método «Envío por taller», que calcula con esas elecciones. Standard y Express dejan de ofrecerse (borrado lógico;
 *   `down` los recupera).
 * Este archivo solo exporta la clase: TypeORM trata cada exportación como una migración.
 */
export class WarehouseShipping1791778100000 implements MigrationInterface {
    async up(runner: QueryRunner) {
        await runner.query(`CREATE TABLE "shipping_carrier" (
            "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
            "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
            "id" SERIAL NOT NULL,
            "channelId" integer,
            "baseCarrierId" integer,
            "name" character varying(100) NOT NULL,
            "service" character varying(120) NOT NULL DEFAULT '',
            "phone" character varying(30) NOT NULL DEFAULT '',
            "email" character varying(120) NOT NULL DEFAULT '',
            "website" character varying(255) NOT NULL DEFAULT '',
            "trackingUrl" character varying(255) NOT NULL DEFAULT '',
            "notes" text NOT NULL DEFAULT '',
            "active" boolean NOT NULL DEFAULT true,
            "position" integer NOT NULL DEFAULT 0,
            "rates" jsonb NOT NULL DEFAULT '[]',
            CONSTRAINT "PK_shipping_carrier" PRIMARY KEY ("id"),
            CONSTRAINT "FK_shipping_carrier_channel" FOREIGN KEY ("channelId") REFERENCES "channel"("id") ON DELETE CASCADE,
            CONSTRAINT "FK_shipping_carrier_base" FOREIGN KEY ("baseCarrierId") REFERENCES "shipping_carrier"("id") ON DELETE SET NULL
        )`);
        await runner.query(`CREATE INDEX "IDX_shipping_carrier_channel" ON "shipping_carrier" ("channelId")`);
        await runner.query(`CREATE TABLE "warehouse_shipping_settings" (
            "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
            "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
            "id" SERIAL NOT NULL,
            "channelId" integer NOT NULL,
            "originProvince" character varying(60) NOT NULL DEFAULT 'Tungurahua',
            "originCanton" character varying(60) NOT NULL DEFAULT 'Cevallos',
            "defaultPairWeightKg" double precision NOT NULL DEFAULT 1,
            CONSTRAINT "PK_warehouse_shipping_settings" PRIMARY KEY ("id"),
            CONSTRAINT "FK_warehouse_shipping_settings_channel" FOREIGN KEY ("channelId") REFERENCES "channel"("id") ON DELETE CASCADE
        )`);
        await runner.query(`CREATE UNIQUE INDEX "IDX_warehouse_shipping_settings_channel" ON "warehouse_shipping_settings" ("channelId")`);
        for (const [position, carrier] of BASE_CARRIERS.entries()) {
            await runner.query(`INSERT INTO "shipping_carrier" ("name", "service", "website", "notes", "position", "rates") VALUES ($1, $2, $3, $4, $5, $6)`,
                [carrier.name, carrier.service, carrier.website, carrier.notes, position, JSON.stringify(carrier.rates)]);
        }
        await runner.query(`ALTER TABLE "product" ADD "customFieldsPesoparkg" double precision`);
        await runner.query(`ALTER TABLE "order" ADD "customFieldsMarketplaceshipping" text`);

        const [method] = await runner.query(`INSERT INTO "shipping_method" ("code", "checker", "calculator", "fulfillmentHandlerCode")
            VALUES ('envio-por-taller', $1, $2, 'manual-fulfillment') RETURNING "id"`,
            [JSON.stringify({ code: 'marketplace-shipping-eligibility', args: [] }), JSON.stringify({ code: 'marketplace-shipping-calculator', args: [] })]);
        for (const [languageCode, name, description] of [
            ['es', 'Envío por taller', 'Cada taller envía con el transportista que eliges; con envío comunitario, un solo envío.'],
            ['en', 'Shipping by workshop', 'Each workshop ships with the carrier you choose; with community shipping, a single shipment.'],
            ['de', 'Versand je Werkstatt', 'Jede Werkstatt versendet mit dem gewählten Versanddienst; beim Gemeinschaftsversand eine einzige Sendung.'],
        ]) {
            await runner.query(`INSERT INTO "shipping_method_translation" ("languageCode", "name", "description", "baseId") VALUES ($1, $2, $3, $4)`, [languageCode, name, description, method.id]);
        }
        await runner.query(`INSERT INTO "shipping_method_channels_channel" ("shippingMethodId", "channelId")
            SELECT $1, "id" FROM "channel" WHERE "code" = '__default_channel__'`, [method.id]);
        await runner.query(`UPDATE "shipping_method" SET "deletedAt" = now() WHERE "code" IN ('standard-shipping', 'express-shipping') AND "deletedAt" IS NULL`);
    }

    async down(runner: QueryRunner) {
        await runner.query(`UPDATE "shipping_method" SET "deletedAt" = NULL WHERE "code" IN ('standard-shipping', 'express-shipping')`);
        await runner.query(`DELETE FROM "shipping_method_channels_channel" WHERE "shippingMethodId" IN (SELECT "id" FROM "shipping_method" WHERE "code" = 'envio-por-taller')`);
        await runner.query(`DELETE FROM "shipping_method_translation" WHERE "baseId" IN (SELECT "id" FROM "shipping_method" WHERE "code" = 'envio-por-taller')`);
        await runner.query(`UPDATE "shipping_method" SET "deletedAt" = now() WHERE "code" = 'envio-por-taller'`);
        await runner.query(`ALTER TABLE "order" DROP COLUMN "customFieldsMarketplaceshipping"`);
        await runner.query(`ALTER TABLE "product" DROP COLUMN "customFieldsPesoparkg"`);
        await runner.query(`DROP TABLE "warehouse_shipping_settings"`);
        await runner.query(`DROP TABLE "shipping_carrier"`);
    }
}
