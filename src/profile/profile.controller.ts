import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  type AddCardDto,
  addCardSchema,
  type ChangePinDto,
  changePinSchema,
  idParamSchema,
  type SubmitKycDto,
  submitKycSchema,
  type UpdateProfileDto,
  updateProfileSchema,
  type UpdateSettingsDto,
  updateSettingsSchema,
} from './profile.schemas.js';
import { ProfileService } from './profile.service.js';

@ApiTags('Profile')
@ApiBearerAuth()
@Controller('profile')
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get()
  @ApiOperation({ summary: 'Get current user profile' })
  getProfile(@CurrentUser('id') userId: string) {
    return this.profileService.getProfile(userId);
  }

  @Patch()
  @ApiOperation({ summary: 'Update profile details' })
  updateProfile(
    @CurrentUser('id') userId: string,
    @Body({ schema: updateProfileSchema }) body: UpdateProfileDto,
  ) {
    return this.profileService.updateProfile(userId, body);
  }

  @Get('kyc')
  @ApiOperation({ summary: 'Get KYC verification status' })
  getKyc(@CurrentUser('id') userId: string) {
    return this.profileService.getKyc(userId);
  }

  @Post('kyc/submit')
  @HttpCode(200)
  @ApiOperation({ summary: 'Submit passport and PINFL for KYC verification' })
  submitKyc(
    @CurrentUser('id') userId: string,
    @Body({ schema: submitKycSchema }) body: SubmitKycDto,
  ) {
    return this.profileService.submitKyc(userId, body);
  }

  @Get('cards')
  @ApiOperation({ summary: 'List linked bank cards (masked)' })
  getCards(@CurrentUser('id') userId: string) {
    return this.profileService.getCards(userId);
  }

  @Post('cards')
  @ApiOperation({ summary: 'Link a new bank card' })
  addCard(
    @CurrentUser('id') userId: string,
    @Body({ schema: addCardSchema }) body: AddCardDto,
  ) {
    return this.profileService.addCard(userId, body);
  }

  @Patch('cards/:cardId/default')
  @ApiOperation({ summary: 'Set default bank card' })
  setDefaultCard(
    @CurrentUser('id') userId: string,
    @Param('cardId', { schema: idParamSchema }) cardId: string,
  ) {
    return this.profileService.setDefaultCard(userId, cardId);
  }

  @Delete('cards/:cardId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Remove a linked bank card' })
  removeCard(
    @CurrentUser('id') userId: string,
    @Param('cardId', { schema: idParamSchema }) cardId: string,
  ) {
    this.profileService.removeCard(userId, cardId);
  }

  @Get('settings')
  @ApiOperation({ summary: 'Get app & security settings' })
  getSettings(@CurrentUser('id') userId: string) {
    return this.profileService.getSettings(userId);
  }

  @Patch('settings')
  @ApiOperation({ summary: 'Update app & security settings' })
  updateSettings(
    @CurrentUser('id') userId: string,
    @Body({ schema: updateSettingsSchema }) body: UpdateSettingsDto,
  ) {
    return this.profileService.updateSettings(userId, body);
  }

  @Post('security/pin')
  @HttpCode(200)
  @ApiOperation({ summary: 'Set or change security PIN code' })
  changePin(
    @CurrentUser('id') userId: string,
    @Body({ schema: changePinSchema }) body: ChangePinDto,
  ) {
    return this.profileService.changePin(userId, body);
  }

  @Get('sessions')
  @ApiOperation({ summary: 'List active device sessions' })
  getSessions(@CurrentUser('id') userId: string) {
    return this.profileService.getSessions(userId);
  }

  @Delete('sessions/:sessionId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Revoke a non-current session' })
  revokeSession(
    @CurrentUser('id') userId: string,
    @Param('sessionId', { schema: idParamSchema }) sessionId: string,
  ) {
    this.profileService.revokeSession(userId, sessionId);
  }
}
