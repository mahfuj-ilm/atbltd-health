import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddGmAndAgmRoles1790000000000 implements MigrationInterface {
  name = 'AddGmAndAgmRoles1790000000000';
  transaction = false;

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."users_role_enum" ADD VALUE IF NOT EXISTS 'general_manager'`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."users_role_enum" ADD VALUE IF NOT EXISTS 'assistant_general_manager'`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."agents_approvalstatus_enum" ADD VALUE IF NOT EXISTS 'approved_by_gm'`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."agents_approvalstatus_enum" ADD VALUE IF NOT EXISTS 'deactivation_approved_by_gm'`,
    );
  }

  public async down(): Promise<void> {
    // PostgreSQL enums cannot easily remove values once added
  }
}
