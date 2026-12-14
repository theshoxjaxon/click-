import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';

describe('ProfileController (e2e)', () => {
  let app: INestApplication;
  const authHeader = { 'x-user-id': 'usr_demo_001' };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects unauthenticated requests with 401', async () => {
    await request(app.getHttpServer()).get('/profile').expect(401);
  });

  it('GET /profile returns the user profile', async () => {
    const res = await request(app.getHttpServer())
      .get('/profile')
      .set(authHeader)
      .expect(200);

    expect(res.body).toMatchObject({
      id: 'usr_demo_001',
      phoneNumber: '+998901234567',
      fullName: 'Azizbek Karimov',
      language: 'uz',
      kycStatus: 'unverified',
    });
  });

  it('PATCH /profile validates body and updates profile', async () => {
    await request(app.getHttpServer())
      .patch('/profile')
      .set(authHeader)
      .send({ language: 'invalid_lang' })
      .expect(400);

    const res = await request(app.getHttpServer())
      .patch('/profile')
      .set(authHeader)
      .send({ fullName: 'Azizbek Alimov', language: 'en' })
      .expect(200);

    expect(res.body.fullName).toBe('Azizbek Alimov');
    expect(res.body.language).toBe('en');
  });

  it('POST /profile/kyc/submit submits KYC and returns 200', async () => {
    const res = await request(app.getHttpServer())
      .post('/profile/kyc/submit')
      .set(authHeader)
      .send({
        passportSeries: 'aa',
        passportNumber: '7654321',
        pinfl: '31405987654321',
      })
      .expect(200);

    expect(res.body).toMatchObject({
      status: 'pending',
      maskedPassport: 'AA ***4321',
      maskedPinfl: '314********321',
    });

    await request(app.getHttpServer())
      .post('/profile/kyc/submit')
      .set(authHeader)
      .send({
        passportSeries: 'AA',
        passportNumber: '7654321',
        pinfl: '31405987654321',
      })
      .expect(409);
  });

  it('manages linked cards (list, add, set default, delete)', async () => {
    const listRes = await request(app.getHttpServer())
      .get('/profile/cards')
      .set(authHeader)
      .expect(200);
    expect(listRes.body).toHaveLength(2);

    const addRes = await request(app.getHttpServer())
      .post('/profile/cards')
      .set(authHeader)
      .send({
        cardNumber: '8600 1234 5678 9012',
        expiry: '11/29',
        holderName: 'Azizbek Alimov',
        label: 'Savings',
      })
      .expect(201);

    expect(addRes.body.maskedNumber).toBe('8600 **** **** 9012');
    expect(addRes.body.cardType).toBe('UZCARD');
    const cardId = addRes.body.id as string;

    const defaultRes = await request(app.getHttpServer())
      .patch(`/profile/cards/${cardId}/default`)
      .set(authHeader)
      .expect(200);
    expect(defaultRes.body.isDefault).toBe(true);

    await request(app.getHttpServer())
      .delete(`/profile/cards/${cardId}`)
      .set(authHeader)
      .expect(204);

    await request(app.getHttpServer())
      .delete(`/profile/cards/${cardId}`)
      .set(authHeader)
      .expect(404);
  });

  it('GET and PATCH /profile/settings', async () => {
    const res = await request(app.getHttpServer())
      .patch('/profile/settings')
      .set(authHeader)
      .send({ theme: 'dark', hideBalances: true })
      .expect(200);

    expect(res.body).toMatchObject({
      theme: 'dark',
      hideBalances: true,
    });
  });

  it('POST /profile/security/pin sets and verifies PIN', async () => {
    await request(app.getHttpServer())
      .post('/profile/security/pin')
      .set(authHeader)
      .send({ newPin: '2468' })
      .expect(200);

    await request(app.getHttpServer())
      .post('/profile/security/pin')
      .set(authHeader)
      .send({ currentPin: '0000', newPin: '1357' })
      .expect(401);

    await request(app.getHttpServer())
      .post('/profile/security/pin')
      .set(authHeader)
      .send({ currentPin: '2468', newPin: '1357' })
      .expect(200);
  });

  it('GET /profile/sessions and DELETE /profile/sessions/:sessionId', async () => {
    const res = await request(app.getHttpServer())
      .get('/profile/sessions')
      .set(authHeader)
      .expect(200);
    expect(res.body).toHaveLength(2);

    await request(app.getHttpServer())
      .delete('/profile/sessions/ses_001')
      .set(authHeader)
      .expect(400);

    await request(app.getHttpServer())
      .delete('/profile/sessions/ses_002')
      .set(authHeader)
      .expect(204);
  });
});
