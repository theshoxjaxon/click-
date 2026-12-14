import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { bigintTransformer } from '../common/money.js';

export type UserRole = 'CLIENT' | 'ADMIN';

@Entity('users')
export class UserEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 20, unique: true })
  phone: string;

  @Column({ type: 'varchar', length: 120 })
  fullName: string;

  @Column({ type: 'varchar', length: 255 })
  passwordHash: string;

  @Column({ type: 'varchar', length: 10, default: 'CLIENT' })
  role: UserRole;

  /** Declared monthly income, tiyin. Used for debt-to-income scoring. */
  @Column({ type: 'bigint', default: 0, transformer: bigintTransformer })
  monthlyIncome: number;

  @CreateDateColumn()
  createdAt: Date;
}

/** The user as the rest of the app sees it: never carries the password hash. */
export interface User {
  id: number;
  phone: string;
  fullName: string;
  role: UserRole;
  monthlyIncome: number;
  createdAt: Date;
}

export function toUser(e: UserEntity): User {
  return {
    id: e.id,
    phone: e.phone,
    fullName: e.fullName,
    role: e.role,
    monthlyIncome: e.monthlyIncome,
    createdAt: e.createdAt,
  };
}
