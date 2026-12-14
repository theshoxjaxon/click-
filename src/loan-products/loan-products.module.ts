import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Clock } from '../common/clock.js';
import { LoanProductEntity } from './loan-product.entity.js';
import { LoanProductsController } from './loan-products.controller.js';
import { LoanProductsService } from './loan-products.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([LoanProductEntity])],
  controllers: [LoanProductsController],
  providers: [LoanProductsService, Clock],
  exports: [LoanProductsService],
})
export class LoanProductsModule {}
