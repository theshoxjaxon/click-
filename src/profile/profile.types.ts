export type AppLanguage = 'uz' | 'ru' | 'en';
export type AppTheme = 'light' | 'dark' | 'system';
export type KycStatus = 'unverified' | 'pending' | 'verified' | 'rejected';
export type CardType = 'UZCARD' | 'HUMO' | 'VISA' | 'MASTERCARD';

export interface ProfileRecord {
  id: string;
  phoneNumber?: string;
  fullName: string;
  username?: string;
  email?: string;
  avatarUrl?: string;
  language: AppLanguage;
  birthDate?: string;
  pinHash?: string;
  createdAt: string;
  updatedAt: string;
}

export interface KycRecord {
  status: KycStatus;
  maskedPassport?: string;
  maskedPinfl?: string;
  submittedAt?: string;
  verifiedAt?: string;
  rejectionReason?: string;
}

export interface CardRecord {
  id: string;
  maskedNumber: string;
  last4: string;
  fingerprint: string;
  expiry: string;
  holderName: string;
  cardType: CardType;
  label?: string;
  isDefault: boolean;
  balance: number;
  createdAt: string;
}

export interface SettingsRecord {
  notificationsEnabled: boolean;
  smsNotifications: boolean;
  biometricEnabled: boolean;
  twoFactorEnabled: boolean;
  hideBalances: boolean;
  theme: AppTheme;
}

export interface SessionRecord {
  id: string;
  deviceName: string;
  platform: string;
  ipAddress: string;
  lastActiveAt: string;
  isCurrent: boolean;
}

export interface UserStore {
  profile: ProfileRecord;
  kyc: KycRecord;
  cards: CardRecord[];
  settings: SettingsRecord;
  sessions: SessionRecord[];
}

export interface ProfileResponse {
  id: string;
  phoneNumber: string | null;
  fullName: string;
  username: string | null;
  email: string | null;
  avatarUrl: string | null;
  language: AppLanguage;
  birthDate: string | null;
  kycStatus: KycStatus;
  hasPin: boolean;
  cardsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CardResponse {
  id: string;
  maskedNumber: string;
  last4: string;
  expiry: string;
  holderName: string;
  cardType: CardType;
  label: string | null;
  isDefault: boolean;
  balance: number;
  createdAt: string;
}
