import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Copia fija de la lista base de transportistas tal como se publicó (revisión de la MR): una migración no debe cambiar si
 * luego se edita `plugins/shipping/base-carriers.ts`. Columnas: nombre, servicio, sitio web, notas y tarifas (JSON).
 */
const BASE_CARRIER_SEED: Array<[string, string, string, string, string]> = [
    ["Servientrega", "Encomienda nacional puerta a puerta", "https://www.servientrega.com.ec", "Tarifas referenciales. Confírmalas con tu oficina de Servientrega.", "[{\"zone\":\"LOCAL\",\"includedKg\":2,\"basePrice\":250,\"extraKgPrice\":75,\"days\":\"1 día hábil\"},{\"zone\":\"PROVINCIAL\",\"includedKg\":2,\"basePrice\":300,\"extraKgPrice\":90,\"days\":\"1 día hábil\"},{\"zone\":\"REGIONAL\",\"includedKg\":2,\"basePrice\":400,\"extraKgPrice\":110,\"days\":\"1 a 2 días hábiles\"},{\"zone\":\"NACIONAL\",\"includedKg\":2,\"basePrice\":550,\"extraKgPrice\":140,\"days\":\"2 a 3 días hábiles\"},{\"zone\":\"GALAPAGOS\",\"includedKg\":2,\"basePrice\":1400,\"extraKgPrice\":400,\"days\":\"5 a 8 días hábiles\"}]"],
    ["Tramaco Express", "Courier nacional", "https://www.tramaco.com.ec", "Tarifas referenciales. Confírmalas con tu oficina de Tramaco.", "[{\"zone\":\"LOCAL\",\"includedKg\":2,\"basePrice\":275,\"extraKgPrice\":75,\"days\":\"1 día hábil\"},{\"zone\":\"PROVINCIAL\",\"includedKg\":2,\"basePrice\":325,\"extraKgPrice\":90,\"days\":\"1 día hábil\"},{\"zone\":\"REGIONAL\",\"includedKg\":2,\"basePrice\":425,\"extraKgPrice\":115,\"days\":\"1 a 2 días hábiles\"},{\"zone\":\"NACIONAL\",\"includedKg\":2,\"basePrice\":575,\"extraKgPrice\":145,\"days\":\"2 a 3 días hábiles\"},{\"zone\":\"GALAPAGOS\",\"includedKg\":2,\"basePrice\":1500,\"extraKgPrice\":420,\"days\":\"5 a 8 días hábiles\"}]"],
    ["Laar Courier", "Courier nacional", "https://www.laarcourier.com", "Tarifas referenciales. Confírmalas con tu oficina de Laar Courier.", "[{\"zone\":\"LOCAL\",\"includedKg\":2,\"basePrice\":250,\"extraKgPrice\":80,\"days\":\"1 día hábil\"},{\"zone\":\"PROVINCIAL\",\"includedKg\":2,\"basePrice\":325,\"extraKgPrice\":95,\"days\":\"1 día hábil\"},{\"zone\":\"REGIONAL\",\"includedKg\":2,\"basePrice\":450,\"extraKgPrice\":120,\"days\":\"1 a 2 días hábiles\"},{\"zone\":\"NACIONAL\",\"includedKg\":2,\"basePrice\":600,\"extraKgPrice\":150,\"days\":\"2 a 3 días hábiles\"},{\"zone\":\"GALAPAGOS\",\"includedKg\":2,\"basePrice\":1600,\"extraKgPrice\":450,\"days\":\"6 a 9 días hábiles\"}]"],
    ["Urbano Express", "Courier nacional", "https://www.urbano.com.ec", "Tarifas referenciales. Sin cobertura en Galápagos en la lista base.", "[{\"zone\":\"LOCAL\",\"includedKg\":2,\"basePrice\":225,\"extraKgPrice\":70,\"days\":\"1 día hábil\"},{\"zone\":\"PROVINCIAL\",\"includedKg\":2,\"basePrice\":300,\"extraKgPrice\":85,\"days\":\"1 a 2 días hábiles\"},{\"zone\":\"REGIONAL\",\"includedKg\":2,\"basePrice\":400,\"extraKgPrice\":105,\"days\":\"2 días hábiles\"},{\"zone\":\"NACIONAL\",\"includedKg\":2,\"basePrice\":525,\"extraKgPrice\":135,\"days\":\"2 a 4 días hábiles\"}]"],
    ["Encomienda en cooperativa de bus", "Retiro en la terminal de destino", "", "Tarifas referenciales. El comprador retira el paquete en la terminal; indica la cooperativa y el horario.", "[{\"zone\":\"PROVINCIAL\",\"includedKg\":5,\"basePrice\":200,\"extraKgPrice\":50,\"days\":\"El mismo día\"},{\"zone\":\"REGIONAL\",\"includedKg\":5,\"basePrice\":300,\"extraKgPrice\":60,\"days\":\"1 día\"},{\"zone\":\"NACIONAL\",\"includedKg\":5,\"basePrice\":450,\"extraKgPrice\":80,\"days\":\"1 a 2 días\"}]"],
    ["Entrega propia del taller", "El taller entrega en persona", "", "Solo en Cevallos y en Tungurahua. Ajusta el precio a tu recorrido.", "[{\"zone\":\"LOCAL\",\"includedKg\":10,\"basePrice\":100,\"extraKgPrice\":0,\"days\":\"El mismo día\"},{\"zone\":\"PROVINCIAL\",\"includedKg\":10,\"basePrice\":250,\"extraKgPrice\":0,\"days\":\"1 día\"}]"]
];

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
        for (const [position, [name, service, website, notes, rates]] of BASE_CARRIER_SEED.entries()) {
            await runner.query(`INSERT INTO "shipping_carrier" ("name", "service", "website", "notes", "position", "rates") VALUES ($1, $2, $3, $4, $5, $6)`,
                [name, service, website, notes, position, rates]);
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
