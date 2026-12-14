import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import type { User } from '../users/user.entity.js';
import {
  applySchema,
  idempotencyKeySchema,
  idSchema,
  paymentSchema,
  type Apply,
  type Payment,
} from './loans.schemas.js';
import { LoansService } from './loans.service.js';

/** The signed-in client's own loans. */
@Controller('loans')
export class LoansController {
  constructor(private readonly loans: LoansService) {}

  @Post()
  apply(@CurrentUser() user: User, @Body({ schema: applySchema }) body: Apply) {
    return this.loans.apply(user, body);
  }

  @Get()
  list(@CurrentUser('id') userId: number) {
    return this.loans.listMine(userId);
  }

  @Get(':id')
  get(
    @CurrentUser('id') userId: number,
    @Param('id', { schema: idSchema }) id: number,
  ) {
    return this.loans.detail(id, userId);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  cancel(
    @CurrentUser('id') userId: number,
    @Param('id', { schema: idSchema }) id: number,
  ) {
    return this.loans.cancel(userId, id);
  }

  @Post(':id/payments')
  pay(
    @CurrentUser() user: User,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: paymentSchema }) body: Payment,
    @Headers('idempotency-key') rawKey?: string,
  ) {
    return this.loans.pay(user, id, body.amount, idempotencyKey(rawKey));
  }

  @Get(':id/payoff')
  payoffQuote(
    @CurrentUser('id') userId: number,
    @Param('id', { schema: idSchema }) id: number,
  ) {
    return this.loans.payoffQuote(userId, id);
  }

  @Post(':id/payoff')
  payoff(
    @CurrentUser() user: User,
    @Param('id', { schema: idSchema }) id: number,
    @Headers('idempotency-key') rawKey?: string,
  ) {
    return this.loans.payoff(user, id, idempotencyKey(rawKey));
  }
}

function idempotencyKey(raw: string | undefined): string | undefined {
  const r = idempotencyKeySchema.safeParse(raw);
  if (!r.success)
    throw new BadRequestException(
      "Idempotency-Key 8–100 belgidan iborat bo'lishi kerak",
    );
  return r.data || undefined;
}
