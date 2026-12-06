import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Payment } from '../../entities/payment.entity';
import { AdminModule } from '../admin/admin.module';
import { EpsService } from './eps.service';
import { EpsController } from './eps.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Payment]), AdminModule],
  controllers: [EpsController],
  providers: [EpsService],
  exports: [EpsService],
})
export class EpsModule {}
