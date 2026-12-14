import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { CredentialsService } from './credentials.service.js';
import { ProfileModule } from '../profile/profile.module.js';
import { JwtAuth } from './jwt-auth.provider.js';
import { UsersRepository } from './users.repository.js';

@Module({
  imports: [ProfileModule],
  controllers: [AuthController],
  providers: [UsersRepository, CredentialsService, JwtAuth],
  exports: [UsersRepository, CredentialsService],
})
export class AuthModule {}

