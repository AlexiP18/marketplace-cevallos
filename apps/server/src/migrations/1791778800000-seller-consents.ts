import { MigrationInterface, QueryRunner } from 'typeorm';

/** ECOMM-134: evidencia de las aceptaciones de términos y tratamiento de datos en el registro de talleres. */
export class SellerConsents1791778800000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE IF NOT EXISTS "seller_consent" (
            "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
            "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
            "id" SERIAL NOT NULL,
            "sellerProfileId" integer,
            "documentCode" character varying(40) NOT NULL,
            "documentVersion" character varying(20) NOT NULL,
            "documentHash" character(64) NOT NULL,
            "subjectEmail" character varying(255) NOT NULL,
            "subjectRuc" character varying(20) NOT NULL,
            "acceptedAt" TIMESTAMP WITH TIME ZONE NOT NULL,
            "clientAcceptedAt" TIMESTAMP WITH TIME ZONE,
            "ipAddress" character varying(64),
            "userAgent" character varying(500),
            "evidenceHash" character(64) NOT NULL,
            CONSTRAINT "PK_seller_consent" PRIMARY KEY ("id"),
            CONSTRAINT "FK_seller_consent_profile" FOREIGN KEY ("sellerProfileId") REFERENCES "seller_profile"("id") ON DELETE SET NULL
        )`);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_seller_consent_profile" ON "seller_consent" ("sellerProfileId")`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS "seller_consent"`);
    }
}
