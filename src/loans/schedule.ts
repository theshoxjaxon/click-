import { addMonths } from '../common/clock.js';

export interface PlannedInstallment {
  number: number;
  dueDate: string;
  principal: number;
  interest: number;
  total: number;
  balanceAfter: number;
}

/**
 * Annuity (equal monthly payments) schedule, all amounts in integer tiyin.
 * The last installment absorbs rounding so principals sum to exactly `principal`.
 */
export function buildAnnuitySchedule(
  principal: number,
  annualRatePercent: number,
  termMonths: number,
  startDate: string,
): {
  monthlyPayment: number;
  totalInterest: number;
  installments: PlannedInstallment[];
} {
  if (!Number.isInteger(principal) || principal <= 0)
    throw new RangeError('principal must be a positive integer');
  if (!Number.isInteger(termMonths) || termMonths <= 0)
    throw new RangeError('termMonths must be a positive integer');

  const r = annualRatePercent / 100 / 12;
  const monthlyPayment =
    r === 0
      ? Math.ceil(principal / termMonths)
      : Math.round((principal * r) / (1 - (1 + r) ** -termMonths));

  const installments: PlannedInstallment[] = [];
  let balance = principal;
  for (let n = 1; n <= termMonths; n++) {
    const interest = Math.round(balance * r);
    const isLast = n === termMonths;
    const principalPart = isLast
      ? balance
      : Math.max(0, Math.min(balance, monthlyPayment - interest));
    balance -= principalPart;
    installments.push({
      number: n,
      dueDate: addMonths(startDate, n),
      principal: principalPart,
      interest,
      total: principalPart + interest,
      balanceAfter: balance,
    });
  }
  const totalInterest = installments.reduce((s, i) => s + i.interest, 0);
  return { monthlyPayment, totalInterest, installments };
}
