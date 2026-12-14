import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Roles } from '../common/roles.js';
import {
  idSchema,
  listQuerySchema,
  rejectSchema,
  type ListQuery,
  type Reject,
} from './loans.schemas.js';
import { LoansService } from './loans.service.js';

@Roles('ADMIN')
@Controller('admin/loans')
export class AdminLoansController {
  constructor(private readonly loans: LoansService) {}

  @Get()
  list(@Query({ schema: listQuerySchema }) q: ListQuery) {
    return this.loans.list(q);
  }

  @Get('stats')
  stats() {
    return this.loans.stats();
  }

  /** Runs the daily overdue/penalty job now. */
  @Post('overdue/run')
  @HttpCode(200)
  runOverdue() {
    return this.loans.refreshOverdue();
  }

  @Get(':id')
  get(@Param('id', { schema: idSchema }) id: number) {
    return this.loans.detail(id);
  }

  @Post(':id/approve')
  @HttpCode(200)
  approve(
    @CurrentUser('id') adminId: number,
    @Param('id', { schema: idSchema }) id: number,
  ) {
    return this.loans.approve(adminId, id);
  }

  @Post(':id/reject')
  @HttpCode(200)
  reject(
    @CurrentUser('id') adminId: number,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: rejectSchema }) body: Reject,
  ) {
    return this.loans.reject(adminId, id, body.reason);
  }
}
