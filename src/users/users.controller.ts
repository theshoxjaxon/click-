import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Patch,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { z } from 'zod';
import { toSom, toTiyin } from '../common/money.js';
import type { User } from './user.entity.js';
import { UsersRepository } from './users.repository.js';

const updateMeSchema = z
  .strictObject({
    fullName: z.string().trim().min(3).max(120),
    monthlyIncome: z.number().nonnegative().max(1e12),
  })
  .partial();
type UpdateMe = z.infer<typeof updateMeSchema>;

export const userResponse = (u: User) => ({
  id: u.id,
  phone: u.phone,
  fullName: u.fullName,
  role: u.role,
  monthlyIncome: toSom(u.monthlyIncome),
  createdAt: u.createdAt,
});

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersRepository) {}

  @Get('me')
  me(@CurrentUser() user: User) {
    return userResponse(user);
  }

  @Patch('me')
  async updateMe(
    @CurrentUser() user: User,
    @Body({ schema: updateMeSchema }) body: UpdateMe,
  ) {
    const updated = await this.users.update(user.id, {
      ...(body.fullName !== undefined && { fullName: body.fullName }),
      ...(body.monthlyIncome !== undefined && {
        monthlyIncome: toTiyin(body.monthlyIncome),
      }),
    });
    if (!updated) throw new NotFoundException();
    return userResponse(updated);
  }
}
