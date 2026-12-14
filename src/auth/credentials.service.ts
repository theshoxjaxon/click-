import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { env } from '../config/env.js';
import type { User } from '../users/user.entity.js';
import { UsersRepository } from '../users/users.repository.js';

@Injectable()
export class CredentialsService implements OnApplicationBootstrap {
  private readonly logger = new Logger(CredentialsService.name);

  constructor(
    private readonly users: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async register(data: {
    phone: string;
    fullName: string;
    password: string;
    monthlyIncome: number;
  }) {
    const passwordHash = await this.passwordHasher.hash(data.password);
    return this.users.create({
      phone: data.phone,
      fullName: data.fullName,
      monthlyIncome: data.monthlyIncome,
      passwordHash,
    });
  }

  /** The user, or null when the phone or the password is wrong (same timing either way). */
  async verify(phone: string, password: string): Promise<User | null> {
    const found = await this.users.findCredentials(phone);
    const valid = await this.passwordHasher.verify(
      password,
      found?.passwordHash,
    );
    if (!valid || !found) return null;
    if (this.passwordHasher.needsRehash(found.passwordHash)) {
      await this.users.update(found.user.id, {
        passwordHash: await this.passwordHasher.hash(password),
      });
    }
    return found.user;
  }

  /** Creates the first admin from ADMIN_PHONE / ADMIN_PASSWORD when it doesn't exist yet. */
  async onApplicationBootstrap() {
    if (!env.ADMIN_PASSWORD) return;
    if (await this.users.findByPhone(env.ADMIN_PHONE)) return;
    await this.users.create({
      phone: env.ADMIN_PHONE,
      fullName: 'Administrator',
      monthlyIncome: 0,
      role: 'ADMIN',
      passwordHash: await this.passwordHasher.hash(env.ADMIN_PASSWORD),
    });
    this.logger.log(`Admin created: ${env.ADMIN_PHONE}`);
  }
}
