import { MigrationInterface, QueryRunner } from 'typeorm';

/** ECOMM-228: foto de perfil del cliente, una por cliente; se borra con el cliente. */
export class AddCustomerAvatar1791781700000 implements MigrationInterface {
    name = 'AddCustomerAvatar1791781700000';

    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "customer_avatar" (
            "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "id" SERIAL NOT NULL,
            "customerId" integer NOT NULL, "mimeType" character varying(20) NOT NULL, "data" bytea NOT NULL, "bytes" integer NOT NULL,
            CONSTRAINT "customer_avatar_pkey" PRIMARY KEY ("id"),
            CONSTRAINT "customer_avatar_bytes_check" CHECK ("bytes" > 0 AND "bytes" <= 524288),
            CONSTRAINT "customer_avatar_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customer"("id") ON DELETE CASCADE)`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_customer_avatar_customer" ON "customer_avatar" ("customerId")`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "customer_avatar"`);
    }
}
