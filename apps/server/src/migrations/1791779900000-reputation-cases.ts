import { MigrationInterface, QueryRunner } from 'typeorm';

/** ECOMM-173: reportes de clientes al rechazar un pago, reclamos de clientes y decisiones del GAD Cevallos. */
export class ReputationCases1791779900000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "marketplace_reputation_case" (
            "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
            "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
            "id" SERIAL NOT NULL,
            "kind" character varying(10) NOT NULL,
            "status" character varying(10) NOT NULL DEFAULT 'OPEN',
            "sellerProfileId" integer NOT NULL,
            "customerId" integer NOT NULL,
            "orderId" integer,
            "orderCode" character varying(50) NOT NULL,
            "strikeId" integer,
            "category" character varying(40) NOT NULL,
            "description" text NOT NULL,
            "requestStrike" boolean NOT NULL DEFAULT false,
            "evidence" jsonb NOT NULL DEFAULT '{}',
            "proof" text NOT NULL DEFAULT '',
            "reportedByUserId" integer,
            "decision" character varying(20),
            "decisionNote" text,
            "decidedAt" TIMESTAMP WITH TIME ZONE,
            "decidedByUserId" integer,
            "suspended" boolean NOT NULL DEFAULT false,
            "sellerStrikeId" integer,
            CONSTRAINT "PK_marketplace_reputation_case" PRIMARY KEY ("id"),
            CONSTRAINT "CHK_marketplace_reputation_case_kind" CHECK ("kind" IN ('REPORT', 'CLAIM')),
            CONSTRAINT "CHK_marketplace_reputation_case_status" CHECK ("status" IN ('OPEN', 'DECIDED')),
            CONSTRAINT "CHK_marketplace_reputation_case_decision" CHECK ("decision" IS NULL OR "decision" IN ('KEEP_STRIKE', 'SUSPEND_ACCOUNT', 'ANNUL_STRIKE', 'SELLER_STRIKE', 'DISMISS')),
            CONSTRAINT "CHK_marketplace_reputation_case_decided" CHECK (("status" = 'DECIDED') = ("decision" IS NOT NULL)),
            CONSTRAINT "FK_marketplace_reputation_case_profile" FOREIGN KEY ("sellerProfileId") REFERENCES "seller_profile"("id") ON DELETE CASCADE,
            CONSTRAINT "FK_marketplace_reputation_case_customer" FOREIGN KEY ("customerId") REFERENCES "customer"("id") ON DELETE CASCADE,
            CONSTRAINT "FK_marketplace_reputation_case_order" FOREIGN KEY ("orderId") REFERENCES "order"("id") ON DELETE SET NULL,
            CONSTRAINT "FK_marketplace_reputation_case_strike" FOREIGN KEY ("strikeId") REFERENCES "marketplace_reputation_strike"("id") ON DELETE SET NULL,
            CONSTRAINT "FK_marketplace_reputation_case_seller_strike" FOREIGN KEY ("sellerStrikeId") REFERENCES "marketplace_reputation_strike"("id") ON DELETE SET NULL
        )`);
        // Un pedido admite un solo reporte y un solo reclamo abiertos a la vez.
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_marketplace_reputation_case_open" ON "marketplace_reputation_case" ("orderCode", "kind") WHERE "status" = 'OPEN'`);
        await queryRunner.query(`CREATE INDEX "IDX_marketplace_reputation_case_status" ON "marketplace_reputation_case" ("status", "createdAt")`);
        await queryRunner.query(`CREATE INDEX "IDX_marketplace_reputation_case_customer" ON "marketplace_reputation_case" ("customerId", "suspended")`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "marketplace_reputation_case"`);
    }
}
