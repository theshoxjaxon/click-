import { daysBetween } from '../common/clock.js';

/** The money fields of one installment, integer tiyin. */
export interface InstallmentState {
  number: number;
  dueDate: string;
  principal: number;
  interest: number;
  penalty: number;
  paidPrincipal: number;
  paidInterest: number;
  paidPenalty: number;
  status: 'PENDING' | 'OVERDUE' | 'PAID';
}

/** Penalties never exceed this share of the installment (principal + interest). */
export const PENALTY_CAP_RATIO = 0.5;

export const remainingOf = (i: InstallmentState) =>
  i.principal -
  i.paidPrincipal +
  (i.interest - i.paidInterest) +
  (i.penalty - i.paidPenalty);

/**
 * Marks installments past their due date as OVERDUE and accrues the penalty:
 * unpaid principal+interest × rate/day × days overdue, capped. Deterministic
 * (recomputed from the dates), never lowered, so running it twice a day is harmless.
 * Mutates and returns the installments that changed.
 */
export function accruePenalties(
  installments: InstallmentState[],
  today: string,
  penaltyRatePerDayPercent: number,
): InstallmentState[] {
  const changed: InstallmentState[] = [];
  for (const i of installments) {
    if (i.status === 'PAID' || i.dueDate >= today) continue;
    const days = daysBetween(i.dueDate, today);
    const unpaidBase =
      i.principal - i.paidPrincipal + (i.interest - i.paidInterest);
    const cap = Math.round((i.principal + i.interest) * PENALTY_CAP_RATIO);
    const accrued = Math.min(
      cap,
      Math.round((unpaidBase * penaltyRatePerDayPercent * days) / 100),
    );
    const penalty = Math.max(i.penalty, accrued);
    if (penalty !== i.penalty || i.status !== 'OVERDUE') {
      i.penalty = penalty;
      i.status = 'OVERDUE';
      changed.push(i);
    }
  }
  return changed;
}

/**
 * Applies a payment to the oldest open installments first; within each one,
 * penalty, then interest, then principal. Returns the unapplied rest (0 when
 * the amount fit). Mutates the installments.
 */
export function allocatePayment(
  installments: InstallmentState[],
  amount: number,
) {
  let left = amount;
  const touched: InstallmentState[] = [];
  const sorted = [...installments].sort((a, b) => a.number - b.number);
  for (const i of sorted) {
    if (left <= 0) break;
    if (i.status === 'PAID') continue;
    const before = left;
    const pen = Math.min(left, i.penalty - i.paidPenalty);
    i.paidPenalty += pen;
    left -= pen;
    const int = Math.min(left, i.interest - i.paidInterest);
    i.paidInterest += int;
    left -= int;
    const pr = Math.min(left, i.principal - i.paidPrincipal);
    i.paidPrincipal += pr;
    left -= pr;
    if (remainingOf(i) === 0) i.status = 'PAID';
    if (left !== before) touched.push(i);
  }
  return { rest: left, touched };
}

/**
 * Early payoff quote: everything due up to and including the current period
 * in full; for later periods only the principal (their interest is waived).
 */
export function payoffQuote(installments: InstallmentState[], today: string) {
  const open = installments
    .filter((i) => i.status !== 'PAID')
    .sort((a, b) => a.number - b.number);
  // The current period is the first open installment whose due date is today or later.
  const current = open.find((i) => i.dueDate >= today);
  let amount = 0;
  let waivedInterest = 0;
  for (const i of open) {
    if (current && i.number > current.number) {
      amount += i.principal - i.paidPrincipal;
      waivedInterest += i.interest - i.paidInterest;
    } else {
      amount += remainingOf(i);
    }
  }
  return { amount, waivedInterest, currentNumber: current?.number ?? null };
}

/** Waives future-period interest, as the payoff quote assumed. Mutates. */
export function waiveFutureInterest(
  installments: InstallmentState[],
  currentNumber: number | null,
) {
  if (currentNumber === null) return [];
  const changed: InstallmentState[] = [];
  for (const i of installments) {
    if (
      i.status !== 'PAID' &&
      i.number > currentNumber &&
      i.interest !== i.paidInterest
    ) {
      i.interest = i.paidInterest;
      changed.push(i);
    }
  }
  return changed;
}
