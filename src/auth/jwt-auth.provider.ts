import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import type { User } from '../users/user.entity.js';
import { UsersRepository } from '../users/users.repository.js';
import './auth.types.js';

@Injectable()
export class JwtAuth extends JwtBearerProvider<User> {
  constructor(
    private readonly users: UsersRepository,
    registry: AuthenticationRegistry,
  ) {
    super(); // verifies with the module's accessToken options
    registry.registerProvider(this);
  }

  /** Loads the user on every request: role changes and deletions apply at once. */
  validate({ sub }: JwtClaims) {
    const id = Number(sub);
    return Number.isInteger(id) && id > 0 ? this.users.findById(id) : null;
  }
}
