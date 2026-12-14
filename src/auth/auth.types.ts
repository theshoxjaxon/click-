import type { User } from '../users/user.entity.js';

// Tell @nestjs/authentication the user type once: @CurrentUser() and the providers follow it.
declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: User;
    refreshTokens: false;
  }
}
