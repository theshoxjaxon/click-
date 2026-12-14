import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { type AuthenticatedUser, CurrentUser, ProfileAuthGuard } from './profile.guard.js';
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
@ApiSecurity('x-user-id')
@UseGuards(ProfileAuthGuard)
@Controller('profile')
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get()
  @ApiOperation({ summary: 'Get current user profile' })
  getProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.profileService.getProfile(user.id);
  }

  @Patch()
  @ApiOperation({ summary: 'Update profile details' })
  updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: updateProfileSchema }) body: UpdateProfileDto,
  ) {
    return this.profileService.updateProfile(user.id, body);
  }

  @Get('kyc')
  @ApiOperation({ summary: 'Get KYC verification status' })
  getKyc(@CurrentUser() user: AuthenticatedUser) {
    return this.profileService.getKyc(user.id);
  }

  @Post('kyc/submit')
  @HttpCode(200)
  @ApiOperation({ summary: 'Submit passport and PINFL for KYC verification' })
  submitKyc(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: submitKycSchema }) body: SubmitKycDto,
  ) {
    return this.profileService.submitKyc(user.id, body);
  }

  @Get('cards')
  @ApiOperation({ summary: 'List linked bank cards (masked)' })
  getCards(@CurrentUser() user: AuthenticatedUser) {
    return this.profileService.getCards(user.id);
  }

  @Post('cards')
  @ApiOperation({ summary: 'Link a new bank card' })
  addCard(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: addCardSchema }) body: AddCardDto,
  ) {
    return this.profileService.addCard(user.id, body);
  }

  @Patch('cards/:cardId/default')
  @ApiOperation({ summary: 'Set default bank card' })
  setDefaultCard(
    @CurrentUser() user: AuthenticatedUser,
    @Param('cardId', { schema: idParamSchema }) cardId: string,
  ) {
    return this.profileService.setDefaultCard(user.id, cardId);
  }

  @Delete('cards/:cardId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Remove a linked bank card' })
  removeCard(
    @CurrentUser() user: AuthenticatedUser,
    @Param('cardId', { schema: idParamSchema }) cardId: string,
  ) {
    this.profileService.removeCard(user.id, cardId);
  }

  @Get('settings')
  @ApiOperation({ summary: 'Get app & security settings' })
  getSettings(@CurrentUser() user: AuthenticatedUser) {
    return this.profileService.getSettings(user.id);
  }

  @Patch('settings')
  @ApiOperation({ summary: 'Update app & security settings' })
  updateSettings(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: updateSettingsSchema }) body: UpdateSettingsDto,
  ) {
    return this.profileService.updateSettings(user.id, body);
  }

  @Post('security/pin')
  @HttpCode(200)
  @ApiOperation({ summary: 'Set or change security PIN code' })
  changePin(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: changePinSchema }) body: ChangePinDto,
  ) {
    return this.profileService.changePin(user.id, body);
  }

  @Get('sessions')
  @ApiOperation({ summary: 'List active device sessions' })
  getSessions(@CurrentUser() user: AuthenticatedUser) {
    return this.profileService.getSessions(user.id);
  }

  @Delete('sessions/:sessionId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Revoke a non-current session' })
  revokeSession(
    @CurrentUser() user: AuthenticatedUser,
    @Param('sessionId', { schema: idParamSchema }) sessionId: string,
  ) {
    this.profileService.revokeSession(user.id, sessionId);
  }
}
