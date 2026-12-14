import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthenticationModule } from '@nestjs/authentication';
import { createObserveModule } from '@nestjs/observe';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { env } from './config/env.js';
import { LoanProductsModule } from './loan-products/loan-products.module.js';
import { LoansModule } from './loans/loans.module.js';
import { UsersModule } from './users/users.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

if (env.DB_PATH !== ':memory:')
  mkdirSync(dirname(env.DB_PATH), { recursive: true });

@Module({
  imports: [
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'click',
    }),
    TypeOrmModule.forRoot({
      type: 'better-sqlite3',
      database: env.DB_PATH,
      autoLoadEntities: true,
      // Creates the tables on first start. Switch to migrations before real production data.
      synchronize: true,
    }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    // Global guard: every route needs a bearer token unless marked @Public().
    AuthenticationModule.forRoot({
      accessToken: { key: env.JWT_SECRET, ttl: env.JWT_TTL },
      refreshToken: false,
    }),
    UsersModule,
    AuthModule,
    LoanProductsModule,
    LoansModule,
  ],
  controllers: [AppController],
  providers: [AppService, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
