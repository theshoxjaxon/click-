import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Clock } from '../common/clock.js';
import { LoanProductsModule } from '../loan-products/loan-products.module.js';
import { UsersModule } from '../users/users.module.js';
import { AdminLoansController } from './admin-loans.controller.js';
import {
  InstallmentEntity,
  LoanEntity,
  PaymentEntity,
} from './loan.entities.js';
import { LoansController } from './loans.controller.js';
import { LoansService } from './loans.service.js';
import { OverdueJob } from './overdue.job.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([LoanEntity, InstallmentEntity, PaymentEntity]),
    LoanProductsModule,
    UsersModule,
  ],
  controllers: [LoansController, AdminLoansController],
  providers: [LoansService, OverdueJob, Clock],
})
export class LoansModule {}
