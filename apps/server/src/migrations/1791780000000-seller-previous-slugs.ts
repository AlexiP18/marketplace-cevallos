import { MigrationInterface, QueryRunner } from 'typeorm';

/** ECOMM-184: slugs anteriores de cada taller, para redirigir sus enlaces y QR ya impresos al slug nuevo. */
export class SellerPreviousSlugs1791780000000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "seller_profile" ADD "previousSlugs" jsonb NOT NULL DEFAULT '[]'`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "seller_profile" DROP COLUMN "previousSlugs"`);
    }
}
