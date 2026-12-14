import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ProfileRepository } from './profile.repository.js';
import type {
  AddCardDto,
  ChangePinDto,
  SubmitKycDto,
  UpdateProfileDto,
  UpdateSettingsDto,
} from './profile.schemas.js';
import type {
  CardRecord,
  CardResponse,
  CardType,
  KycRecord,
  ProfileResponse,
  SessionRecord,
  SettingsRecord,
  UserStore,
} from './profile.types.js';

@Injectable()
export class ProfileService {
  constructor(private readonly repository: ProfileRepository) {}

  /** Called once at registration so every signed-up user has a profile. */
  createProfile(user: { id: string; email: string; name?: string }): void {
    this.repository.createUser(user);
  }

  getProfile(userId: string): ProfileResponse {
    const user = this.requireUser(userId);
    return this.toProfileResponse(user);
  }

  updateProfile(userId: string, dto: UpdateProfileDto): ProfileResponse {
    const user = this.requireUser(userId);

    if (dto.username !== undefined) {
      const existingOwnerId = this.repository.findUserIdByUsername(dto.username);
      if (existingOwnerId && existingOwnerId !== userId) {
        throw new ConflictException('Username is already taken');
      }
      user.profile.username = dto.username;
    }

    if (dto.fullName !== undefined) user.profile.fullName = dto.fullName;
    if (dto.email !== undefined) user.profile.email = dto.email;
    if (dto.avatarUrl !== undefined) user.profile.avatarUrl = dto.avatarUrl;
    if (dto.language !== undefined) user.profile.language = dto.language;
    if (dto.birthDate !== undefined) user.profile.birthDate = dto.birthDate;

    user.profile.updatedAt = new Date().toISOString();
    return this.toProfileResponse(user);
  }

  getKyc(userId: string): KycRecord {
    const user = this.requireUser(userId);
    return { ...user.kyc };
  }

  submitKyc(userId: string, dto: SubmitKycDto): KycRecord {
    const user = this.requireUser(userId);

    if (user.kyc.status === 'verified') {
      throw new ConflictException('Identity is already verified');
    }
    if (user.kyc.status === 'pending') {
      throw new ConflictException('KYC verification is already pending');
    }

    user.kyc = {
      status: 'pending',
      maskedPassport: `${dto.passportSeries} ***${dto.passportNumber.slice(-4)}`,
      maskedPinfl: `${dto.pinfl.slice(0, 3)}********${dto.pinfl.slice(-3)}`,
      submittedAt: new Date().toISOString(),
    };

    return { ...user.kyc };
  }

  getCards(userId: string): CardResponse[] {
    const user = this.requireUser(userId);
    return user.cards.map((card) => this.toCardResponse(card));
  }

  addCard(userId: string, dto: AddCardDto): CardResponse {
    const user = this.requireUser(userId);
    const fingerprint = this.fingerprintCard(dto.cardNumber);

    if (user.cards.some((c) => c.fingerprint === fingerprint)) {
      throw new ConflictException('This card is already linked');
    }

    const card: CardRecord = {
      id: `crd_${randomUUID().slice(0, 8)}`,
      maskedNumber: `${dto.cardNumber.slice(0, 4)} **** **** ${dto.cardNumber.slice(-4)}`,
      last4: dto.cardNumber.slice(-4),
      fingerprint,
      expiry: dto.expiry,
      holderName: dto.holderName.toUpperCase(),
      cardType: this.detectCardType(dto.cardNumber),
      label: dto.label,
      isDefault: user.cards.length === 0,
      balance: 0,
      createdAt: new Date().toISOString(),
    };

    user.cards.push(card);
    return this.toCardResponse(card);
  }

  setDefaultCard(userId: string, cardId: string): CardResponse {
    const user = this.requireUser(userId);
    const target = user.cards.find((c) => c.id === cardId);
    if (!target) {
      throw new NotFoundException('Card not found');
    }

    for (const card of user.cards) {
      card.isDefault = card.id === cardId;
    }

    return this.toCardResponse(target);
  }

  removeCard(userId: string, cardId: string): void {
    const user = this.requireUser(userId);
    const index = user.cards.findIndex((c) => c.id === cardId);
    if (index === -1) {
      throw new NotFoundException('Card not found');
    }

    const [removed] = user.cards.splice(index, 1);
    if (removed.isDefault && user.cards.length > 0) {
      user.cards[0].isDefault = true;
    }
  }

  getSettings(userId: string): SettingsRecord {
    const user = this.requireUser(userId);
    return { ...user.settings };
  }

  updateSettings(userId: string, dto: UpdateSettingsDto): SettingsRecord {
    const user = this.requireUser(userId);
    Object.assign(user.settings, dto);
    return { ...user.settings };
  }

  changePin(userId: string, dto: ChangePinDto): { updated: true } {
    const user = this.requireUser(userId);

    if (user.profile.pinHash) {
      if (!dto.currentPin || !this.verifyPin(dto.currentPin, user.profile.pinHash)) {
        throw new UnauthorizedException('Current PIN is incorrect');
      }
    }

    user.profile.pinHash = this.hashPin(dto.newPin);
    user.profile.updatedAt = new Date().toISOString();
    return { updated: true };
  }

  getSessions(userId: string): SessionRecord[] {
    const user = this.requireUser(userId);
    return user.sessions.map((s) => ({ ...s }));
  }

  revokeSession(userId: string, sessionId: string): void {
    const user = this.requireUser(userId);
    const index = user.sessions.findIndex((s) => s.id === sessionId);
    if (index === -1) {
      throw new NotFoundException('Session not found');
    }
    if (user.sessions[index].isCurrent) {
      throw new BadRequestException('Cannot revoke the current active session');
    }
    user.sessions.splice(index, 1);
  }

  private requireUser(userId: string): UserStore {
    const user = this.repository.findUser(userId);
    if (!user) {
      throw new NotFoundException('Profile not found');
    }
    return user;
  }

  private toProfileResponse(user: UserStore): ProfileResponse {
    const { profile, kyc, cards } = user;
    return {
      id: profile.id,
      phoneNumber: profile.phoneNumber ?? null,
      fullName: profile.fullName,
      username: profile.username ?? null,
      email: profile.email ?? null,
      avatarUrl: profile.avatarUrl ?? null,
      language: profile.language,
      birthDate: profile.birthDate ?? null,
      kycStatus: kyc.status,
      hasPin: Boolean(profile.pinHash),
      cardsCount: cards.length,
      createdAt: profile.createdAt,
      updatedAt: profile.updatedAt,
    };
  }

  private toCardResponse(card: CardRecord): CardResponse {
    return {
      id: card.id,
      maskedNumber: card.maskedNumber,
      last4: card.last4,
      expiry: card.expiry,
      holderName: card.holderName,
      cardType: card.cardType,
      label: card.label ?? null,
      isDefault: card.isDefault,
      balance: card.balance,
      createdAt: card.createdAt,
    };
  }

  private detectCardType(cardNumber: string): CardType {
    if (cardNumber.startsWith('8600') || cardNumber.startsWith('5614')) return 'UZCARD';
    if (cardNumber.startsWith('9860')) return 'HUMO';
    if (cardNumber.startsWith('4')) return 'VISA';
    return 'MASTERCARD';
  }

  private fingerprintCard(cardNumber: string): string {
    return createHash('sha256').update(cardNumber).digest('hex');
  }

  private hashPin(pin: string): string {
    const salt = randomBytes(16).toString('hex');
    const derived = scryptSync(pin, salt, 32).toString('hex');
    return `${salt}:${derived}`;
  }

  private verifyPin(pin: string, storedHash: string): boolean {
    const [salt, keyHex] = storedHash.split(':');
    if (!salt || !keyHex) return false;
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derivedBuf = scryptSync(pin, salt, 32);
    return keyBuf.length === derivedBuf.length && timingSafeEqual(keyBuf, derivedBuf);
  }
}
