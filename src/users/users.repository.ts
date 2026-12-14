import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { toUser, User, UserEntity, UserRole } from './user.entity.js';

@Injectable()
export class UsersRepository {
  constructor(
    @InjectRepository(UserEntity) private readonly repo: Repository<UserEntity>,
  ) {}

  async findById(id: number): Promise<User | null> {
    const e = await this.repo.findOneBy({ id });
    return e ? toUser(e) : null;
  }

  async findByPhone(phone: string): Promise<User | null> {
    const e = await this.repo.findOneBy({ phone });
    return e ? toUser(e) : null;
  }

  /** The hash stays here: only credential checks see it. */
  async findCredentials(
    phone: string,
  ): Promise<{ user: User; passwordHash: string } | null> {
    const e = await this.repo.findOneBy({ phone });
    return e ? { user: toUser(e), passwordHash: e.passwordHash } : null;
  }

  async create(data: {
    phone: string;
    fullName: string;
    passwordHash: string;
    monthlyIncome: number;
    role?: UserRole;
  }): Promise<User> {
    try {
      const e = await this.repo.save(
        this.repo.create({ role: 'CLIENT', ...data }),
      );
      return toUser(e);
    } catch (err) {
      if (
        err instanceof QueryFailedError &&
        /UNIQUE|duplicate/i.test(err.message)
      ) {
        throw new ConflictException(
          "Bu telefon raqam allaqachon ro'yxatdan o'tgan",
        );
      }
      throw err;
    }
  }

  async update(
    id: number,
    changes: Partial<
      Pick<UserEntity, 'fullName' | 'monthlyIncome' | 'passwordHash'>
    >,
  ) {
    await this.repo.update({ id }, changes);
    return this.findById(id);
  }
}
