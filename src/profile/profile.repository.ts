import { Injectable } from '@nestjs/common';
import type { SettingsRecord, UserStore } from './profile.types.js';

const defaultSettings = (): SettingsRecord => ({
  notificationsEnabled: true,
  smsNotifications: true,
  biometricEnabled: false,
  twoFactorEnabled: false,
  hideBalances: false,
  theme: 'system',
});

@Injectable()
export class ProfileRepository {
  private readonly store = new Map<string, UserStore>();

  constructor() {
    this.seed();
  }

  private seed(): void {
    const now = new Date().toISOString();
    this.store.set('usr_demo_001', {
      profile: {
        id: 'usr_demo_001',
        phoneNumber: '+998901234567',
        fullName: 'Azizbek Karimov',
        username: 'azizbek_k',
        email: 'azizbek@click.uz',
        language: 'uz',
        birthDate: '1998-05-14',
        createdAt: now,
        updatedAt: now,
      },
      kyc: {
        status: 'unverified',
      },
      cards: [
        {
          id: 'crd_001',
          maskedNumber: '8600 **** **** 1234',
          last4: '1234',
          fingerprint: 'fp_demo_uzcard_1234',
          expiry: '12/28',
          holderName: 'AZIZBEK KARIMOV',
          cardType: 'UZCARD',
          label: 'Asosiy karta',
          isDefault: true,
          balance: 2_450_000,
          createdAt: now,
        },
        {
          id: 'crd_002',
          maskedNumber: '9860 **** **** 5678',
          last4: '5678',
          fingerprint: 'fp_demo_humo_5678',
          expiry: '08/27',
          holderName: 'AZIZBEK KARIMOV',
          cardType: 'HUMO',
          label: 'Ish haqi',
          isDefault: false,
          balance: 890_000,
          createdAt: now,
        },
      ],
      settings: defaultSettings(),
      sessions: [
        {
          id: 'ses_001',
          deviceName: 'iPhone 15 Pro',
          platform: 'iOS',
          ipAddress: '195.158.1.42',
          lastActiveAt: now,
          isCurrent: true,
        },
        {
          id: 'ses_002',
          deviceName: 'Chrome on Windows',
          platform: 'Web',
          ipAddress: '195.158.1.99',
          lastActiveAt: now,
          isCurrent: false,
        },
      ],
    });
  }

  createUser(user: { id: string; email: string; name?: string }): void {
    const now = new Date().toISOString();
    this.store.set(user.id, {
      profile: {
        id: user.id,
        fullName: user.name ?? user.email.split('@')[0],
        email: user.email,
        language: 'uz',
        createdAt: now,
        updatedAt: now,
      },
      kyc: { status: 'unverified' },
      cards: [],
      settings: defaultSettings(),
      sessions: [],
    });
  }

  findUser(userId: string): UserStore | undefined {
    return this.store.get(userId);
  }

  findUserIdByUsername(username: string): string | undefined {
    const normalized = username.toLowerCase();
    for (const [id, user] of this.store.entries()) {
      if (user.profile.username?.toLowerCase() === normalized) {
        return id;
      }
    }
    return undefined;
  }
}
