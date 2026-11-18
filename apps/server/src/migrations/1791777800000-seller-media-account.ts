import { MigrationInterface, QueryRunner } from 'typeorm';

/** ECOMM-103: cuenta de Cloudinary propia de cada taller y copias del sistema pendientes de borrar. */
export class SellerMediaAccount1791777800000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "seller_media_account" (
            "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
            "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
            "id" SERIAL NOT NULL,
            "channelId" integer NOT NULL,
            "cloudName" character varying(100) NOT NULL,
            "apiKey" character varying(100) NOT NULL,
            "secretCiphertext" text NOT NULL,
            "verifiedAt" TIMESTAMP WITH TIME ZONE NOT NULL,
            "lastError" character varying(500),
            "lastErrorAt" TIMESTAMP WITH TIME ZONE,
            CONSTRAINT "PK_seller_media_account" PRIMARY KEY ("id"),
            CONSTRAINT "FK_seller_media_account_channel" FOREIGN KEY ("channelId") REFERENCES "channel"("id") ON DELETE CASCADE
        )`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_seller_media_account_channel" ON "seller_media_account" ("channelId")`);
        await queryRunner.query(`CREATE TABLE "media_pending_deletion" (
            "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
            "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
            "id" SERIAL NOT NULL,
            "identifier" character varying(600) NOT NULL,
            "deleteAfter" TIMESTAMP WITH TIME ZONE NOT NULL,
            CONSTRAINT "PK_media_pending_deletion" PRIMARY KEY ("id")
        )`);
        await queryRunner.query(`CREATE INDEX "IDX_media_pending_deletion_after" ON "media_pending_deletion" ("deleteAfter")`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "media_pending_deletion"`);
        await queryRunner.query(`DROP TABLE "seller_media_account"`);
    }
}
