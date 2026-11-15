import { MigrationInterface, QueryRunner } from 'typeorm';

/** ECOMM-68: personalización de la página pública de cada taller (fondo, colores e información). */
export class WorkshopStorefront1791777000000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "workshop_storefront" (
            "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
            "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
            "id" SERIAL NOT NULL,
            "sellerProfileId" integer NOT NULL,
            "backgroundType" character varying(10) NOT NULL,
            "backgroundPreset" character varying(40) NOT NULL,
            "gradientFrom" character varying(7) NOT NULL,
            "gradientTo" character varying(7) NOT NULL,
            "gradientAngle" smallint NOT NULL,
            "solidColor" character varying(7) NOT NULL,
            "backgroundImageId" integer,
            "overlayOpacity" smallint NOT NULL,
            "primaryColor" character varying(7) NOT NULL,
            "accentColor" character varying(7) NOT NULL,
            "tagline" character varying(140) NOT NULL DEFAULT '',
            "about" text NOT NULL DEFAULT '',
            "schedule" character varying(200) NOT NULL DEFAULT '',
            "showAddress" boolean NOT NULL DEFAULT true,
            "showPhone" boolean NOT NULL DEFAULT true,
            "showWhatsapp" boolean NOT NULL DEFAULT true,
            "showSocial" boolean NOT NULL DEFAULT true,
            "showWholesaleLink" boolean NOT NULL DEFAULT true,
            CONSTRAINT "PK_workshop_storefront" PRIMARY KEY ("id"),
            CONSTRAINT "REL_workshop_storefront_profile" UNIQUE ("sellerProfileId"),
            CONSTRAINT "CHK_workshop_storefront_type" CHECK ("backgroundType" IN ('PRESET', 'GRADIENT', 'SOLID', 'IMAGE')),
            CONSTRAINT "CHK_workshop_storefront_overlay" CHECK ("overlayOpacity" BETWEEN 20 AND 80),
            CONSTRAINT "CHK_workshop_storefront_angle" CHECK ("gradientAngle" BETWEEN 0 AND 360),
            CONSTRAINT "FK_workshop_storefront_profile" FOREIGN KEY ("sellerProfileId") REFERENCES "seller_profile"("id") ON DELETE CASCADE,
            CONSTRAINT "FK_workshop_storefront_image" FOREIGN KEY ("backgroundImageId") REFERENCES "asset"("id") ON DELETE SET NULL
        )`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "workshop_storefront"`);
    }
}
