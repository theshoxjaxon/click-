import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { bigintTransformer, toSom } from '../common/money.js';

@Entity('loan_products')
export class LoanProductEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 120 })
  name: string;

  /** Nominal annual interest rate, percent (24 = 24%). */
  @Column({ type: 'real' })
  annualRate: number;

  /** Tiyin. */
  @Column({ type: 'bigint', transformer: bigintTransformer })
  minAmount: number;

  /** Tiyin. */
  @Column({ type: 'bigint', transformer: bigintTransformer })
  maxAmount: number;

  @Column({ type: 'integer' })
  minTermMonths: number;

  @Column({ type: 'integer' })
  maxTermMonths: number;

  /** Penalty per overdue day on the unpaid installment, percent (0.1 = 0.1%/day). */
  @Column({ type: 'real', default: 0.1 })
  penaltyRatePerDay: number;

  @Column({ type: 'boolean', default: true })
  active: boolean;

  @CreateDateColumn()
  createdAt: Date;
}

export const productResponse = (p: LoanProductEntity) => ({
  id: p.id,
  name: p.name,
  annualRate: p.annualRate,
  minAmount: toSom(p.minAmount),
  maxAmount: toSom(p.maxAmount),
  minTermMonths: p.minTermMonths,
  maxTermMonths: p.maxTermMonths,
  penaltyRatePerDay: p.penaltyRatePerDay,
  active: p.active,
});
