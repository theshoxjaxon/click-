import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ProfileRepository } from './profile.repository.js';
import { ProfileService } from './profile.service.js';

describe('ProfileService', () => {
  let service: ProfileService;
  const userId = 'usr_demo_001';

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [ProfileService, ProfileRepository],
    }).compile();

    service = moduleRef.get(ProfileService);
  });

  it('returns the user profile summary', () => {
    const profile = service.getProfile(userId);
    expect(profile.id).toBe(userId);
    expect(profile.phoneNumber).toBe('+998901234567');
    expect(profile.kycStatus).toBe('unverified');
    expect(profile.cardsCount).toBe(2);
    expect(profile.hasPin).toBe(false);
  });

  it('throws NotFoundException for an unknown user', () => {
    expect(() => service.getProfile('usr_missing')).toThrow(NotFoundException);
  });

  it('updates profile fields and preserves unspecified ones', () => {
    const updated = service.updateProfile(userId, {
      fullName: 'Azizbek Rakhimov',
      language: 'ru',
    });
    expect(updated.fullName).toBe('Azizbek Rakhimov');
    expect(updated.language).toBe('ru');
    expect(updated.phoneNumber).toBe('+998901234567');
  });

  it('submits KYC and prevents duplicate submission while pending', () => {
    const kyc = service.submitKyc(userId, {
      passportSeries: 'AD',
      passportNumber: '1234567',
      pinfl: '31405981234567',
    });
    expect(kyc.status).toBe('pending');
    expect(kyc.maskedPassport).toBe('AD ***4567');
    expect(kyc.maskedPinfl).toBe('314********567');

    expect(() =>
      service.submitKyc(userId, {
        passportSeries: 'AD',
        passportNumber: '1234567',
        pinfl: '31405981234567',
      }),
    ).toThrow(ConflictException);
  });

  it('adds a card with masked number and detects card type', () => {
    const card = service.addCard(userId, {
      cardNumber: '4242424242424242',
      expiry: '05/29',
      holderName: 'Azizbek Karimov',
      label: 'Travel',
    });
    expect(card.maskedNumber).toBe('4242 **** **** 4242');
    expect(card.cardType).toBe('VISA');
    expect(card.isDefault).toBe(false);
  });

  it('prevents linking the same card twice', () => {
    service.addCard(userId, {
      cardNumber: '8600111122223333',
      expiry: '01/29',
      holderName: 'Azizbek Karimov',
    });

    expect(() =>
      service.addCard(userId, {
        cardNumber: '8600111122223333',
        expiry: '01/29',
        holderName: 'Azizbek Karimov',
      }),
    ).toThrow(ConflictException);
  });

  it('sets default card and promotes another card when default is removed', () => {
    const cards = service.getCards(userId);
    const secondId = cards[1].id;

    const updated = service.setDefaultCard(userId, secondId);
    expect(updated.isDefault).toBe(true);

    service.removeCard(userId, secondId);
    const remaining = service.getCards(userId);
    expect(remaining).toHaveLength(1);
    expect(remaining[0].isDefault).toBe(true);
  });

  it('hashes and verifies PIN on change', () => {
    expect(service.changePin(userId, { newPin: '1234' })).toEqual({ updated: true });
    expect(service.getProfile(userId).hasPin).toBe(true);

    expect(() =>
      service.changePin(userId, { currentPin: '0000', newPin: '5678' }),
    ).toThrow(UnauthorizedException);

    expect(service.changePin(userId, { currentPin: '1234', newPin: '5678' })).toEqual({
      updated: true,
    });
  });

  it('revokes non-current sessions and blocks revoking the current session', () => {
    const sessions = service.getSessions(userId);
    const current = sessions.find((s) => s.isCurrent)!;
    const other = sessions.find((s) => !s.isCurrent)!;

    expect(() => service.revokeSession(userId, current.id)).toThrow(BadRequestException);

    service.revokeSession(userId, other.id);
    expect(service.getSessions(userId)).toHaveLength(1);
  });
});
