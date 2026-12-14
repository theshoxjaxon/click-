import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { bigintTransformer } from '../common/money.js';

export type LoanStatus =
  'PENDING' | 'ACTIVE' | 'REJECTED' | 'CANCELLED' | 'CLOSED';

const money = { type: 'bigint' as const, transformer: bigintTransformer };

@Entity('loans')
@Index(['userId', 'status'])
export class LoanEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'integer' })
  userId: number;

  @Column({ type: 'integer' })
  productId: number;

  /** Copied from the product at application time: later product edits don't change signed loans. */
  @Column({ type: 'varchar', length: 120 })
  productName: string;

  @Column({ type: 'real' })
  annualRate: number;

  @Column({ type: 'real' })
  penaltyRatePerDay: number;

  @Column(money)
  principal: number;

  @Column({ type: 'integer' })
  termMonths: number;

  /** Expected annuity payment, tiyin. */
  @Column(money)
  monthlyPayment: number;

  @Column({ type: 'varchar', length: 12, default: 'PENDING' })
  status: LoanStatus;

  @Column({ type: 'varchar', length: 500, nullable: true })
  decisionReason: string | null;

  @Column({ type: 'integer', nullable: true })
  decidedBy: number | null;

  @Column({ type: 'datetime', nullable: true })
  decidedAt: Date | null;

  /** YYYY-MM-DD, the day the money was disbursed (approval). */
  @Column({ type: 'varchar', length: 10, nullable: true })
  disbursedOn: string | null;

  @Column({ type: 'datetime', nullable: true })
  closedAt: Date | null;

  /** Optimistic lock: every state change bumps it, a stale writer gets 409. */
  @Column({ type: 'integer', default: 0 })
  version: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

@Entity('loan_installments')
@Unique(['loanId', 'number'])
@Index(['status', 'dueDate'])
export class InstallmentEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'integer' })
  loanId: number;

  @Column({ type: 'integer' })
  number: number;

  /** YYYY-MM-DD */
  @Column({ type: 'varchar', length: 10 })
  dueDate: string;

  @Column(money) principal: number;
  @Column(money) interest: number;
  @Column({ ...money, default: 0 }) penalty: number;
  @Column({ ...money, default: 0 }) paidPrincipal: number;
  @Column({ ...money, default: 0 }) paidInterest: number;
  @Column({ ...money, default: 0 }) paidPenalty: number;

  @Column({ type: 'varchar', length: 10, default: 'PENDING' })
  status: 'PENDING' | 'OVERDUE' | 'PAID';

  @Column({ type: 'datetime', nullable: true })
  paidAt: Date | null;
}

@Entity('loan_payments')
@Unique(['loanId', 'idempotencyKey'])
export class PaymentEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'integer' })
  @Index()
  loanId: number;

  @Column({ type: 'integer' })
  userId: number;

  @Column(money)
  amount: number;

  @Column({ type: 'varchar', length: 10 })
  kind: 'REGULAR' | 'PAYOFF';

  /** From the Idempotency-Key header: a retried request returns the first result. */
  @Column({ type: 'varchar', length: 100, nullable: true })
  idempotencyKey: string | null;

  @CreateDateColumn()
  createdAt: Date;
}
