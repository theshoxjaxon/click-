import { toSom } from '../common/money.js';
import type {
  InstallmentEntity,
  LoanEntity,
  PaymentEntity,
} from './loan.entities.js';
import { remainingOf } from './loan-math.js';

export const loanSummary = (l: LoanEntity) => ({
  id: l.id,
  userId: l.userId,
  productId: l.productId,
  productName: l.productName,
  principal: toSom(l.principal),
  termMonths: l.termMonths,
  annualRate: l.annualRate,
  penaltyRatePerDay: l.penaltyRatePerDay,
  monthlyPayment: toSom(l.monthlyPayment),
  status: l.status,
  decisionReason: l.decisionReason,
  decidedAt: l.decidedAt,
  disbursedOn: l.disbursedOn,
  closedAt: l.closedAt,
  createdAt: l.createdAt,
});

export const installmentResponse = (i: InstallmentEntity) => ({
  number: i.number,
  dueDate: i.dueDate,
  principal: toSom(i.principal),
  interest: toSom(i.interest),
  penalty: toSom(i.penalty),
  total: toSom(i.principal + i.interest + i.penalty),
  paid: toSom(i.paidPrincipal + i.paidInterest + i.paidPenalty),
  remaining: toSom(remainingOf(i)),
  status: i.status,
  paidAt: i.paidAt,
});

export const paymentResponse = (p: PaymentEntity) => ({
  id: p.id,
  amount: toSom(p.amount),
  kind: p.kind,
  createdAt: p.createdAt,
});

export function loanDetail(
  l: LoanEntity,
  installments: InstallmentEntity[],
  payments: PaymentEntity[],
  today: string,
) {
  const open = installments
    .filter((i) => i.status !== 'PAID')
    .sort((a, b) => a.number - b.number);
  const outstanding = open.reduce((s, i) => s + remainingOf(i), 0);
  const overdue = open.filter((i) => i.dueDate < today);
  const next = open[0];
  return {
    ...loanSummary(l),
    summary: {
      outstanding: toSom(outstanding),
      outstandingPrincipal: toSom(
        open.reduce((s, i) => s + i.principal - i.paidPrincipal, 0),
      ),
      overdueAmount: toSom(overdue.reduce((s, i) => s + remainingOf(i), 0)),
      overdueInstallments: overdue.length,
      totalPaid: toSom(payments.reduce((s, p) => s + p.amount, 0)),
      nextPayment: next
        ? {
            number: next.number,
            dueDate: next.dueDate,
            amount: toSom(remainingOf(next)),
          }
        : null,
    },
    schedule: [...installments]
      .sort((a, b) => a.number - b.number)
      .map(installmentResponse),
    payments: [...payments].sort((a, b) => a.id - b.id).map(paymentResponse),
  };
}
