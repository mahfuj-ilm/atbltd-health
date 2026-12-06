import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEpsPaymentFields1791000000000 implements MigrationInterface {
  name = 'AddEpsPaymentFields1791000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "merchantTransactionId" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "epsTransactionId" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "financialEntity" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "gatewayResponse" jsonb`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_payments_merchantTransactionId" ON "payments" ("merchantTransactionId") WHERE "merchantTransactionId" IS NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_payments_merchantTransactionId"`);
    await queryRunner.query(`ALTER TABLE "payments" DROP COLUMN IF EXISTS "gatewayResponse"`);
    await queryRunner.query(`ALTER TABLE "payments" DROP COLUMN IF EXISTS "financialEntity"`);
    await queryRunner.query(`ALTER TABLE "payments" DROP COLUMN IF EXISTS "epsTransactionId"`);
    await queryRunner.query(`ALTER TABLE "payments" DROP COLUMN IF EXISTS "merchantTransactionId"`);
  }
}
