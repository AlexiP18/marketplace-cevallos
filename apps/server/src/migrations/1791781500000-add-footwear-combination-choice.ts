import { MigrationInterface, QueryRunner } from 'typeorm';

/** ECOMM-220: combinaciones elegidas en «Gestionar variantes», una fila por producto y almacén. */
export class AddFootwearCombinationChoice1791781500000 implements MigrationInterface {
    name = 'AddFootwearCombinationChoice1791781500000';

    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "footwear_combination_choice" (
            "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "id" SERIAL NOT NULL,
            "channelId" integer NOT NULL, "productId" integer NOT NULL,
            "colors" jsonb, "uppers" jsonb, "soles" jsonb, "ranges" jsonb, "excluded" jsonb NOT NULL DEFAULT '[]',
            CONSTRAINT "footwear_combination_choice_pkey" PRIMARY KEY ("id"),
            CONSTRAINT "footwear_combination_choice_unique" UNIQUE ("productId", "channelId"),
            CONSTRAINT "footwear_combination_choice_channelId_fkey" FOREIGN KEY ("channelId") REFERENCES "channel"("id") ON DELETE CASCADE,
            CONSTRAINT "footwear_combination_choice_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE)`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "footwear_combination_choice"`);
    }
}
