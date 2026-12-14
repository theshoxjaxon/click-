import { ConflictException, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

export interface User {
  id: string;
  email: string;
  name?: string;
}

interface StoredUser extends User {
  passwordHash: string;
}

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: User;
  }
}

@Injectable()
export class UsersRepository {
  private readonly byId = new Map<string, StoredUser>();
  private readonly byEmail = new Map<string, StoredUser>();

  async create(email: string, passwordHash: string, name?: string): Promise<User> {
    const normalized = email.trim().toLowerCase();
    if (this.byEmail.has(normalized)) {
      throw new ConflictException('Email is already registered');
    }

    const stored: StoredUser = {
      id: randomUUID(),
      email: normalized,
      ...(name ? { name } : {}),
      passwordHash,
    };

    this.byId.set(stored.id, stored);
    this.byEmail.set(normalized, stored);

    return this.toPublicUser(stored);
  }

  async findById(id: string): Promise<User | null> {
    const found = this.byId.get(id);
    return found ? this.toPublicUser(found) : null;
  }

  async findCredentials(email: string): Promise<{ user: User; passwordHash: string } | null> {
    const found = this.byEmail.get(email.trim().toLowerCase());
    if (!found) return null;
    return { user: this.toPublicUser(found), passwordHash: found.passwordHash };
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    const found = this.byId.get(id);
    if (found) {
      found.passwordHash = passwordHash;
    }
  }

  private toPublicUser(stored: StoredUser): User {
    return {
      id: stored.id,
      email: stored.email,
      ...(stored.name ? { name: stored.name } : {}),
    };
  }
}

