import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { Clock } from '../common/clock.js';
import { toSom, toTiyin } from '../common/money.js';
import { Roles } from '../common/roles.js';
import { buildAnnuitySchedule } from '../loans/schedule.js';
import { productResponse } from './loan-product.entity.js';
import {
  calculatorQuerySchema,
  createProductSchema,
  idSchema,
  updateProductSchema,
  type CalculatorQuery,
  type CreateProduct,
  type UpdateProduct,
} from './loan-products.schemas.js';
import { LoanProductsService } from './loan-products.service.js';

@Controller('loan-products')
export class LoanProductsController {
  constructor(
    private readonly products: LoanProductsService,
    private readonly clock: Clock,
  ) {}

  @Public()
  @Get()
  async list() {
    return (await this.products.list(true)).map(productResponse);
  }

  /** Loan calculator: the monthly payment and full schedule, before applying. */
  @Public()
  @Get('calculator')
  async calculate(
    @Query({ schema: calculatorQuerySchema }) q: CalculatorQuery,
  ) {
    const p = await this.products.get(q.productId);
    const amount = toTiyin(q.amount);
    if (!p.active) throw new BadRequestException('Mahsulot faol emas');
    if (amount < p.minAmount || amount > p.maxAmount) {
      throw new BadRequestException(
        `Summa ${toSom(p.minAmount)} – ${toSom(p.maxAmount)} oralig'ida bo'lishi kerak`,
      );
    }
    if (q.termMonths < p.minTermMonths || q.termMonths > p.maxTermMonths) {
      throw new BadRequestException(
        `Muddat ${p.minTermMonths} – ${p.maxTermMonths} oy oralig'ida bo'lishi kerak`,
      );
    }
    const s = buildAnnuitySchedule(
      amount,
      p.annualRate,
      q.termMonths,
      this.clock.today(),
    );
    return {
      product: productResponse(p),
      amount: toSom(amount),
      termMonths: q.termMonths,
      monthlyPayment: toSom(s.monthlyPayment),
      totalInterest: toSom(s.totalInterest),
      totalPayable: toSom(amount + s.totalInterest),
      schedule: s.installments.map((i) => ({
        number: i.number,
        dueDate: i.dueDate,
        principal: toSom(i.principal),
        interest: toSom(i.interest),
        total: toSom(i.total),
        balanceAfter: toSom(i.balanceAfter),
      })),
    };
  }

  @Public()
  @Get(':id')
  async get(@Param('id', { schema: idSchema }) id: number) {
    return productResponse(await this.products.get(id));
  }

  @Roles('ADMIN')
  @Post()
  async create(@Body({ schema: createProductSchema }) body: CreateProduct) {
    return productResponse(await this.products.create(body));
  }

  @Roles('ADMIN')
  @Patch(':id')
  async update(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateProductSchema }) body: UpdateProduct,
  ) {
    return productResponse(await this.products.update(id, body));
  }
}
