import { Module } from '@nestjs/common';
import { ProfileController } from './profile.controller.js';
import { ProfileAuthGuard } from './profile.guard.js';
import { ProfileRepository } from './profile.repository.js';
import { ProfileService } from './profile.service.js';

@Module({
  controllers: [ProfileController],
  providers: [ProfileService, ProfileRepository, ProfileAuthGuard],
  exports: [ProfileService],
})
export class ProfileModule {}
