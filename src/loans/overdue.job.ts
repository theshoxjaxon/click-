import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { env } from '../config/env.js';
import { LoansService } from './loans.service.js';

@Injectable()
export class OverdueJob {
  private readonly logger = new Logger(OverdueJob.name);

  constructor(private readonly loans: LoansService) {}

  /** Every day at 00:05 local time: overdue installments and penalties. */
  @Cron('5 0 * * *', { name: 'loans-overdue', timeZone: env.APP_TZ })
  async run() {
    try {
      const r = await this.loans.refreshOverdue();
      this.logger.log(
        `Overdue refresh ${r.asOf}: ${r.updated} installments updated`,
      );
    } catch (err) {
      this.logger.error(
        'Overdue refresh failed',
        err instanceof Error ? err.stack : String(err),
      );
    }
  }
}
