import { MigrationInterface, QueryRunner } from 'typeorm';

/** Códigos de motivo admitidos en un ajuste de stock; deben coincidir con `ADJUSTMENT_REASONS`. */
const REASONS = `'DIFERENCIA_CONTEO', 'DETERIORO', 'ERROR_REGISTRO', 'MUESTRA', 'OTRO'`;

/**
 * ECOMM-202 (Fase 3, contingencias): un QR dañado se reemplaza por otro y queda anulado, con el código que lo reemplaza;
 * el ajuste de stock guarda un código de motivo; y las notas del kardex solo se escriben una vez (se crean vacías al
 * publicarse el movimiento y se completan con el motivo en la misma operación).
 */
export class WarehouseLabelReplacement1791780700000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "label_code" ADD COLUMN "voidedAt" TIMESTAMP, ADD COLUMN "replacedById" integer`);
        await queryRunner.query(`ALTER TABLE "label_code" ADD CONSTRAINT "label_code_replaced_by_fkey" FOREIGN KEY ("replacedById") REFERENCES "label_code"("id") ON DELETE RESTRICT`);
        await queryRunner.query(`ALTER TABLE "label_code" ADD CONSTRAINT "label_code_replacement_check" CHECK ("replacedById" IS NULL OR ("voidedAt" IS NOT NULL AND "replacedById" <> "id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "label_code_replaced_by_unique" ON "label_code" ("replacedById") WHERE "replacedById" IS NOT NULL`);
        await queryRunner.query(`ALTER TABLE "warehouse_movement_note" ADD COLUMN "reasonCode" varchar(24) CONSTRAINT "warehouse_movement_note_reason_code_check" CHECK ("reasonCode" IS NULL OR "reasonCode" IN (${REASONS}))`);
        await queryRunner.query(`CREATE FUNCTION prevent_warehouse_movement_note_change() RETURNS trigger AS $$
            BEGIN
                IF TG_OP = 'UPDATE' AND OLD.reason = '' AND OLD."reasonCode" IS NULL AND NEW."stockMovementId" = OLD."stockMovementId" THEN RETURN NEW; END IF;
                RAISE EXCEPTION 'Las notas del kardex no se modifican; registra un nuevo movimiento.';
            END; $$ LANGUAGE plpgsql`);
        await queryRunner.query(`CREATE TRIGGER warehouse_movement_note_write_once BEFORE UPDATE OR DELETE ON "warehouse_movement_note" FOR EACH ROW EXECUTE FUNCTION prevent_warehouse_movement_note_change()`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TRIGGER warehouse_movement_note_write_once ON "warehouse_movement_note"`);
        await queryRunner.query(`DROP FUNCTION prevent_warehouse_movement_note_change()`);
        await queryRunner.query(`ALTER TABLE "warehouse_movement_note" DROP COLUMN "reasonCode"`);
        await queryRunner.query(`DROP INDEX "label_code_replaced_by_unique"`);
        await queryRunner.query(`ALTER TABLE "label_code" DROP CONSTRAINT "label_code_replacement_check"`);
        await queryRunner.query(`ALTER TABLE "label_code" DROP CONSTRAINT "label_code_replaced_by_fkey"`);
        await queryRunner.query(`ALTER TABLE "label_code" DROP COLUMN "replacedById", DROP COLUMN "voidedAt"`);
    }
}
