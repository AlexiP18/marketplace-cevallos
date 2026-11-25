import { MigrationInterface, QueryRunner } from 'typeorm';

/** ECOMM-118: envíos comunitarios, su hilo de coordinación y los avisos de los almacenes. Solo exporta la clase. */
export class CommunityShipments1791778200000 implements MigrationInterface {
    async up(runner: QueryRunner) {
        await runner.query(`CREATE TABLE "community_shipment" (
            "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
            "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
            "id" SERIAL NOT NULL,
            "aggregateOrderId" integer NOT NULL,
            "orderCode" character varying(40) NOT NULL,
            "consolidatorChannelId" integer NOT NULL,
            "carrierName" character varying(100) NOT NULL,
            "carrierPhone" character varying(30) NOT NULL DEFAULT '',
            "trackingUrl" character varying(255) NOT NULL DEFAULT '',
            "destination" character varying(200) NOT NULL DEFAULT '',
            "totalWeightKg" double precision NOT NULL,
            "cost" integer NOT NULL,
            "status" character varying(20) NOT NULL DEFAULT 'PENDING',
            "trackingCode" character varying(80) NOT NULL DEFAULT '',
            "participants" jsonb NOT NULL DEFAULT '[]',
            CONSTRAINT "PK_community_shipment" PRIMARY KEY ("id"),
            CONSTRAINT "FK_community_shipment_order" FOREIGN KEY ("aggregateOrderId") REFERENCES "order"("id") ON DELETE CASCADE,
            CONSTRAINT "CHK_community_shipment_status" CHECK ("status" IN ('PENDING', 'SHIPPED', 'CANCELLED'))
        )`);
        await runner.query(`CREATE UNIQUE INDEX "IDX_community_shipment_order" ON "community_shipment" ("aggregateOrderId")`);
        await runner.query(`CREATE TABLE "community_shipment_message" (
            "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
            "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
            "id" SERIAL NOT NULL,
            "shipmentId" integer NOT NULL,
            "channelId" integer NOT NULL,
            "author" character varying(160) NOT NULL,
            "body" text NOT NULL,
            CONSTRAINT "PK_community_shipment_message" PRIMARY KEY ("id"),
            CONSTRAINT "FK_community_shipment_message_shipment" FOREIGN KEY ("shipmentId") REFERENCES "community_shipment"("id") ON DELETE CASCADE
        )`);
        await runner.query(`CREATE INDEX "IDX_community_shipment_message_shipment" ON "community_shipment_message" ("shipmentId")`);
        await runner.query(`CREATE TABLE "shipping_notification" (
            "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
            "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
            "id" SERIAL NOT NULL,
            "channelId" integer NOT NULL,
            "kind" character varying(40) NOT NULL,
            "title" character varying(200) NOT NULL,
            "body" text NOT NULL DEFAULT '',
            "communityShipmentId" integer,
            "readAt" TIMESTAMP,
            CONSTRAINT "PK_shipping_notification" PRIMARY KEY ("id"),
            CONSTRAINT "FK_shipping_notification_channel" FOREIGN KEY ("channelId") REFERENCES "channel"("id") ON DELETE CASCADE,
            CONSTRAINT "FK_shipping_notification_shipment" FOREIGN KEY ("communityShipmentId") REFERENCES "community_shipment"("id") ON DELETE CASCADE
        )`);
        await runner.query(`CREATE INDEX "IDX_shipping_notification_channel" ON "shipping_notification" ("channelId")`);
    }

    async down(runner: QueryRunner) {
        await runner.query(`DROP TABLE "shipping_notification"`);
        await runner.query(`DROP TABLE "community_shipment_message"`);
        await runner.query(`DROP TABLE "community_shipment"`);
    }
}
