import { MigrationInterface, QueryRunner } from 'typeorm';

/** ECOMM-152: strikes de reputación de talleres y clientes (máximo 3). */
export class ReputationStrikes1791779700000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "marketplace_reputation_strike" (
            "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
            "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
            "id" SERIAL NOT NULL,
            "target" character varying(10) NOT NULL,
            "sellerProfileId" integer NOT NULL,
            "customerId" integer,
            "orderId" integer,
            "orderCode" character varying(50),
            "category" character varying(40) NOT NULL,
            "reason" text NOT NULL,
            "status" character varying(10) NOT NULL DEFAULT 'ACTIVE',
            "issuedByUserId" integer,
            "closedAt" TIMESTAMP WITH TIME ZONE,
            "closedReason" text,
            "closedByUserId" integer,
            CONSTRAINT "PK_marketplace_reputation_strike" PRIMARY KEY ("id"),
            CONSTRAINT "CHK_marketplace_reputation_strike_target" CHECK ("target" IN ('SELLER', 'CUSTOMER')),
            CONSTRAINT "CHK_marketplace_reputation_strike_customer" CHECK (("target" = 'CUSTOMER') = ("customerId" IS NOT NULL)),
            CONSTRAINT "CHK_marketplace_reputation_strike_status" CHECK ("status" IN ('ACTIVE', 'ANNULLED', 'RESOLVED')),
            CONSTRAINT "FK_marketplace_reputation_strike_profile" FOREIGN KEY ("sellerProfileId") REFERENCES "seller_profile"("id") ON DELETE CASCADE,
            CONSTRAINT "FK_marketplace_reputation_strike_customer" FOREIGN KEY ("customerId") REFERENCES "customer"("id") ON DELETE CASCADE,
            CONSTRAINT "FK_marketplace_reputation_strike_order" FOREIGN KEY ("orderId") REFERENCES "order"("id") ON DELETE SET NULL
        )`);
        // Un pedido admite un solo strike vigente al cliente.
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_marketplace_reputation_strike_order" ON "marketplace_reputation_strike" ("orderId") WHERE "target" = 'CUSTOMER' AND "status" = 'ACTIVE'`);
        await queryRunner.query(`CREATE INDEX "IDX_marketplace_reputation_strike_profile" ON "marketplace_reputation_strike" ("target", "sellerProfileId", "status")`);
        await queryRunner.query(`CREATE INDEX "IDX_marketplace_reputation_strike_customer" ON "marketplace_reputation_strike" ("customerId", "status")`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "marketplace_reputation_strike"`);
    }
}
