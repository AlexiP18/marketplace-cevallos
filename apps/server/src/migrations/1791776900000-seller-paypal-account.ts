import { MigrationInterface, QueryRunner } from 'typeorm';

/** ECOMM-60: cuenta PayPal propia de cada taller, con el secreto cifrado (AES-256-GCM). */
export class SellerPaypalAccount1791776900000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "seller_paypal_account" (
            "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
            "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
            "id" SERIAL NOT NULL,
            "channelId" integer NOT NULL,
            "clientId" character varying(200) NOT NULL,
            "environment" character varying(10) NOT NULL,
            "secretCiphertext" text NOT NULL,
            "verifiedAt" TIMESTAMP WITH TIME ZONE NOT NULL,
            CONSTRAINT "PK_seller_paypal_account" PRIMARY KEY ("id"),
            CONSTRAINT "CHK_seller_paypal_environment" CHECK ("environment" IN ('sandbox', 'live')),
            CONSTRAINT "FK_seller_paypal_account_channel" FOREIGN KEY ("channelId") REFERENCES "channel"("id") ON DELETE CASCADE
        )`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_seller_paypal_account_channel" ON "seller_paypal_account" ("channelId")`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "seller_paypal_account"`);
    }
}
