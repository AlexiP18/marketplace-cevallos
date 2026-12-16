import { MigrationInterface, QueryRunner } from 'typeorm';

/** ECOMM-235: campañas de temporada del superadministrador y la decisión de cada taller. */
export class AddSeasonCampaigns1791781800000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "season_campaign" (
            "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
            "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
            "id" SERIAL NOT NULL,
            "name" character varying(60) NOT NULL,
            "percent" integer,
            "freeShippingMinimum" integer,
            "startsAt" TIMESTAMP NOT NULL,
            "endsAt" TIMESTAMP NOT NULL,
            "enabled" boolean NOT NULL DEFAULT true,
            "promotionId" integer,
            "shippingPromotionId" integer,
            "deletedAt" TIMESTAMP,
            CONSTRAINT "PK_season_campaign" PRIMARY KEY ("id"),
            CONSTRAINT "UQ_season_campaign_promotion" UNIQUE ("promotionId"),
            CONSTRAINT "UQ_season_campaign_shipping_promotion" UNIQUE ("shippingPromotionId"),
            CONSTRAINT "FK_season_campaign_promotion" FOREIGN KEY ("promotionId") REFERENCES "promotion"("id") ON DELETE SET NULL,
            CONSTRAINT "FK_season_campaign_shipping_promotion" FOREIGN KEY ("shippingPromotionId") REFERENCES "promotion"("id") ON DELETE SET NULL
        )`);
        await queryRunner.query(`CREATE TABLE "season_campaign_workshop" (
            "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
            "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
            "id" SERIAL NOT NULL,
            "campaignId" integer NOT NULL,
            "sellerProfileId" integer NOT NULL,
            "channelId" integer NOT NULL,
            "joined" boolean NOT NULL,
            "decidedById" integer,
            CONSTRAINT "PK_season_campaign_workshop" PRIMARY KEY ("id"),
            CONSTRAINT "FK_season_campaign_workshop_campaign" FOREIGN KEY ("campaignId") REFERENCES "season_campaign"("id") ON DELETE CASCADE,
            CONSTRAINT "FK_season_campaign_workshop_profile" FOREIGN KEY ("sellerProfileId") REFERENCES "seller_profile"("id") ON DELETE CASCADE,
            CONSTRAINT "FK_season_campaign_workshop_channel" FOREIGN KEY ("channelId") REFERENCES "channel"("id") ON DELETE CASCADE,
            CONSTRAINT "FK_season_campaign_workshop_admin" FOREIGN KEY ("decidedById") REFERENCES "administrator"("id") ON DELETE SET NULL
        )`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_season_campaign_workshop_unique" ON "season_campaign_workshop" ("campaignId", "sellerProfileId")`);
        await queryRunner.query(`CREATE INDEX "IDX_season_campaign_workshop_channel" ON "season_campaign_workshop" ("channelId")`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "season_campaign_workshop"`);
        await queryRunner.query(`DROP TABLE "season_campaign"`);
    }
}
