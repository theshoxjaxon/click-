import { addMonths } from '../common/clock.js';
import {
  accruePenalties,
  allocatePayment,
  payoffQuote,
  remainingOf,
  waiveFutureInterest,
  type InstallmentState,
} from './loan-math.js';
import { buildAnnuitySchedule } from './schedule.js';

const toState = (
  principal: number,
  rate: number,
  term: number,
  start: string,
): InstallmentState[] =>
  buildAnnuitySchedule(principal, rate, term, start).installments.map((i) => ({
    number: i.number,
    dueDate: i.dueDate,
    principal: i.principal,
    interest: i.interest,
    penalty: 0,
    paidPrincipal: 0,
    paidInterest: 0,
    paidPenalty: 0,
    status: 'PENDING',
  }));

describe('addMonths', () => {
  it('clamps to the end of shorter months', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonths('2026-11-15', 3)).toBe('2027-02-15');
  });
});

describe('buildAnnuitySchedule', () => {
  it('repays exactly the principal, with equal payments but the last', () => {
    const s = buildAnnuitySchedule(10_000_000_00, 24, 12, '2026-01-10');
    expect(s.installments).toHaveLength(12);
    expect(s.installments.reduce((a, i) => a + i.principal, 0)).toBe(
      10_000_000_00,
    );
    expect(s.installments.at(-1)!.balanceAfter).toBe(0);
    // 10M so'm, 24%/yr, 12 months: ~945 596 so'm a month.
    expect(s.monthlyPayment).toBe(945_595_97);
    for (const i of s.installments.slice(0, -1))
      expect(i.total).toBe(s.monthlyPayment);
    expect(
      Math.abs(s.installments.at(-1)!.total - s.monthlyPayment),
    ).toBeLessThan(12);
    expect(s.installments[0].dueDate).toBe('2026-02-10');
  });

  it('handles a zero rate', () => {
    const s = buildAnnuitySchedule(1000, 0, 3, '2026-01-01');
    expect(s.installments.map((i) => i.principal)).toEqual([334, 334, 332]);
    expect(s.totalInterest).toBe(0);
  });

  it('rejects bad input', () => {
    expect(() => buildAnnuitySchedule(0, 10, 12, '2026-01-01')).toThrow(
      RangeError,
    );
    expect(() => buildAnnuitySchedule(100, 10, 0, '2026-01-01')).toThrow(
      RangeError,
    );
  });
});

describe('accruePenalties', () => {
  it('marks overdue and accrues per day, idempotently and capped', () => {
    const inst = toState(1_200_000, 12, 12, '2026-01-01'); // first due 2026-02-01
    const base = inst[0].principal + inst[0].interest;
    expect(accruePenalties(inst, '2026-02-01', 0.1)).toHaveLength(0); // due today: not overdue
    expect(accruePenalties(inst, '2026-02-11', 0.1)).toHaveLength(1);
    expect(inst[0].status).toBe('OVERDUE');
    expect(inst[0].penalty).toBe(Math.round((base * 0.1 * 10) / 100));
    expect(accruePenalties(inst, '2026-02-11', 0.1)).toHaveLength(0); // same day again: no change
    accruePenalties(inst, '2030-01-01', 0.1);
    expect(inst[0].penalty).toBe(Math.round(base * 0.5));
  });
});

describe('allocatePayment', () => {
  it('pays penalty, then interest, then principal, oldest first', () => {
    const inst = toState(1_200_000, 12, 12, '2026-01-01');
    inst[0].penalty = 500;
    const { rest } = allocatePayment(inst, 500 + inst[0].interest + 10);
    expect(rest).toBe(0);
    expect(inst[0].paidPenalty).toBe(500);
    expect(inst[0].paidInterest).toBe(inst[0].interest);
    expect(inst[0].paidPrincipal).toBe(10);
    expect(inst[0].status).toBe('PENDING');
  });

  it('spills into the next installments and returns what is left', () => {
    const inst = toState(300_000, 12, 3, '2026-01-01');
    const total = inst.reduce((s, i) => s + remainingOf(i), 0);
    const { rest } = allocatePayment(inst, total + 99);
    expect(rest).toBe(99);
    expect(inst.every((i) => i.status === 'PAID')).toBe(true);
  });
});

describe('payoffQuote', () => {
  it('charges the current period in full and only principal after it', () => {
    const inst = toState(1_200_000, 24, 12, '2026-01-01');
    const q = payoffQuote(inst, '2026-01-15'); // current period: #1 (due 2026-02-01)
    expect(q.currentNumber).toBe(1);
    const expected =
      remainingOf(inst[0]) + inst.slice(1).reduce((s, i) => s + i.principal, 0);
    expect(q.amount).toBe(expected);
    expect(q.waivedInterest).toBe(
      inst.slice(1).reduce((s, i) => s + i.interest, 0),
    );

    waiveFutureInterest(inst, q.currentNumber);
    const { rest } = allocatePayment(inst, q.amount);
    expect(rest).toBe(0);
    expect(inst.every((i) => i.status === 'PAID')).toBe(true);
  });

  it('includes overdue installments in full', () => {
    const inst = toState(1_200_000, 24, 12, '2026-01-01');
    accruePenalties(inst, '2026-03-05', 0.1); // #1 and #2 overdue
    const q = payoffQuote(inst, '2026-03-05');
    expect(q.currentNumber).toBe(3);
    const expected =
      remainingOf(inst[0]) +
      remainingOf(inst[1]) +
      remainingOf(inst[2]) +
      inst.slice(3).reduce((s, i) => s + i.principal, 0);
    expect(q.amount).toBe(expected);
  });
});
