import { MigrationInterface, QueryRunner } from 'typeorm';

/** ECOMM-73: tabla de tallas de cada taller (largo del pie en mm por número). */
export class WorkshopSizeChart1791777100000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "workshop_size_chart" (
            "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
            "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
            "id" SERIAL NOT NULL,
            "sellerProfileId" integer NOT NULL,
            "sizes" text NOT NULL,
            CONSTRAINT "PK_workshop_size_chart" PRIMARY KEY ("id"),
            CONSTRAINT "REL_workshop_size_chart_profile" UNIQUE ("sellerProfileId"),
            CONSTRAINT "FK_workshop_size_chart_profile" FOREIGN KEY ("sellerProfileId") REFERENCES "seller_profile"("id") ON DELETE CASCADE
        )`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "workshop_size_chart"`);
    }
}
