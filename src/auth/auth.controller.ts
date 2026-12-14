import {
  Body,
  Controller,
  HttpCode,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { Public, TokenService } from '@nestjs/authentication';
import { Throttle } from '@nestjs/throttler';
import { toTiyin } from '../common/money.js';
import { userResponse } from '../users/users.controller.js';
import {
  loginSchema,
  registerSchema,
  type Login,
  type Register,
} from './auth.schemas.js';
import { CredentialsService } from './credentials.service.js';

@Public()
@Controller('auth')
export class AuthController {
  constructor(
    private readonly credentials: CredentialsService,
    private readonly tokens: TokenService,
  ) {}

  @Post('register')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async register(@Body({ schema: registerSchema }) body: Register) {
    const user = await this.credentials.register({
      ...body,
      monthlyIncome: toTiyin(body.monthlyIncome),
    });
    const tokens = await this.tokens.issue(String(user.id), {
      method: 'password',
    });
    return { user: userResponse(user), ...tokens };
  }

  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async login(@Body({ schema: loginSchema }) body: Login) {
    const user = await this.credentials.verify(body.phone, body.password);
    if (!user)
      throw new UnauthorizedException("Telefon raqam yoki parol noto'g'ri");
    const tokens = await this.tokens.issue(String(user.id), {
      method: 'password',
    });
    return { user: userResponse(user), ...tokens };
  }
}
