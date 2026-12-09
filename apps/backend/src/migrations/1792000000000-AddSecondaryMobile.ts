import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSecondaryMobile1792000000000 implements MigrationInterface {
  name = 'AddSecondaryMobile1792000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "secondaryMobileNumber" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "primaryMobileActive" boolean NOT NULL DEFAULT true`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "primaryMobileActive"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "secondaryMobileNumber"`);
  }
}
