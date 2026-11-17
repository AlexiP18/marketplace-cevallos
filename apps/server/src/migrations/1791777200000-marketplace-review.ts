import { MigrationInterface, QueryRunner } from 'typeorm';

/** ECOMM-78: reseñas y calificaciones de productos y talleres. */
export class MarketplaceReview1791777200000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "marketplace_review" (
            "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
            "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
            "id" SERIAL NOT NULL,
            "kind" character varying(10) NOT NULL,
            "productId" integer,
            "sellerProfileId" integer NOT NULL,
            "customerId" integer NOT NULL,
            "rating" smallint NOT NULL,
            "title" character varying(120) NOT NULL DEFAULT '',
            "body" text NOT NULL,
            "status" character varying(10) NOT NULL DEFAULT 'PUBLISHED',
            "hiddenReason" character varying(300),
            "response" text,
            "respondedAt" TIMESTAMP WITH TIME ZONE,
            CONSTRAINT "PK_marketplace_review" PRIMARY KEY ("id"),
            CONSTRAINT "CHK_marketplace_review_kind" CHECK ("kind" IN ('PRODUCT', 'WORKSHOP')),
            CONSTRAINT "CHK_marketplace_review_target" CHECK (("kind" = 'PRODUCT') = ("productId" IS NOT NULL)),
            CONSTRAINT "CHK_marketplace_review_rating" CHECK ("rating" BETWEEN 1 AND 5),
            CONSTRAINT "CHK_marketplace_review_status" CHECK ("status" IN ('PUBLISHED', 'HIDDEN')),
            CONSTRAINT "FK_marketplace_review_product" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE,
            CONSTRAINT "FK_marketplace_review_profile" FOREIGN KEY ("sellerProfileId") REFERENCES "seller_profile"("id") ON DELETE CASCADE,
            CONSTRAINT "FK_marketplace_review_customer" FOREIGN KEY ("customerId") REFERENCES "customer"("id") ON DELETE CASCADE
        )`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_marketplace_review_product_customer" ON "marketplace_review" ("customerId", "productId") WHERE "kind" = 'PRODUCT'`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_marketplace_review_workshop_customer" ON "marketplace_review" ("customerId", "sellerProfileId") WHERE "kind" = 'WORKSHOP'`);
        await queryRunner.query(`CREATE INDEX "IDX_marketplace_review_profile" ON "marketplace_review" ("sellerProfileId", "kind", "status")`);
        await queryRunner.query(`CREATE INDEX "IDX_marketplace_review_product" ON "marketplace_review" ("productId", "status")`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "marketplace_review"`);
    }
}
