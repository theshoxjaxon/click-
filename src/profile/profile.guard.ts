import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';

export interface AuthenticatedUser {
  id: string;
}

interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

/**
 * Extracts the authenticated user ID from `Authorization: Bearer <userId>`
 * or `x-user-id` header. Rejects unauthenticated requests with 401.
 */
@Injectable()
export class ProfileAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authHeader = request.headers.authorization;
    const headerUserId = request.headers['x-user-id'];

    let userId: string | undefined;

    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      userId = authHeader.slice('Bearer '.length).trim();
    } else if (typeof headerUserId === 'string') {
      userId = headerUserId.trim();
    }

    if (!userId) {
      throw new UnauthorizedException('Authentication required');
    }

    request.user = { id: userId };
    return true;
  }
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
    const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.user) {
      throw new UnauthorizedException('Authentication required');
    }
    return request.user;
  },
);
