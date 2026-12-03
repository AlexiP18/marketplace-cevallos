import { MigrationInterface, QueryRunner } from 'typeorm';

/** ECOMM-186: estilos, suelas, capelladas y rangos de talla propios de cada taller. */
export class WorkshopCatalogValues1791780100000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "workshop_catalog_value" ("createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "id" SERIAL NOT NULL, "channelId" integer NOT NULL, "kind" character varying(20) NOT NULL, "value" character varying(60) NOT NULL, "label" character varying(60) NOT NULL, "sizeFrom" integer, "sizeTo" integer, CONSTRAINT "workshop_catalog_value_unique" UNIQUE ("channelId", "kind", "value"), CONSTRAINT "PK_workshop_catalog_value" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "workshop_catalog_value_channel" ON "workshop_catalog_value" ("channelId")`);
        await queryRunner.query(`ALTER TABLE "workshop_catalog_value" ADD CONSTRAINT "workshop_catalog_value_channelId_fkey" FOREIGN KEY ("channelId") REFERENCES "channel"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "workshop_catalog_value"`);
    }
}
