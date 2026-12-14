import { Injectable } from '@nestjs/common';
import { env } from '../config/env.js';

/** Today's date as YYYY-MM-DD in the app's time zone. Overridden in tests. */
@Injectable()
export class Clock {
  now(): Date {
    return new Date();
  }

  today(): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: env.APP_TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(this.now());
  }
}

/** Adds months to a YYYY-MM-DD date, clamping to the month's last day (Jan 31 + 1 → Feb 28). */
export function addMonths(date: string, months: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return target.toISOString().slice(0, 10);
}

/** Whole days from `from` to `to` (both YYYY-MM-DD); negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}
