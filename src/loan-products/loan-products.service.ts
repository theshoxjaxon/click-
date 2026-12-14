import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { toTiyin } from '../common/money.js';
import { LoanProductEntity } from './loan-product.entity.js';
import type { CreateProduct, UpdateProduct } from './loan-products.schemas.js';

@Injectable()
export class LoanProductsService implements OnApplicationBootstrap {
  constructor(
    @InjectRepository(LoanProductEntity)
    private readonly repo: Repository<LoanProductEntity>,
  ) {}

  list(onlyActive: boolean) {
    return this.repo.find({
      where: onlyActive ? { active: true } : {},
      order: { id: 'ASC' },
    });
  }

  async get(id: number) {
    const p = await this.repo.findOneBy({ id });
    if (!p) throw new NotFoundException('Kredit mahsuloti topilmadi');
    return p;
  }

  create(data: CreateProduct) {
    return this.repo.save(
      this.repo.create({
        ...data,
        minAmount: toTiyin(data.minAmount),
        maxAmount: toTiyin(data.maxAmount),
      }),
    );
  }

  async update(id: number, data: UpdateProduct) {
    const current = await this.get(id);
    const next = {
      ...data,
      ...(data.minAmount !== undefined && {
        minAmount: toTiyin(data.minAmount),
      }),
      ...(data.maxAmount !== undefined && {
        maxAmount: toTiyin(data.maxAmount),
      }),
    };
    const minAmount = next.minAmount ?? current.minAmount;
    const maxAmount = next.maxAmount ?? current.maxAmount;
    const minTerm = next.minTermMonths ?? current.minTermMonths;
    const maxTerm = next.maxTermMonths ?? current.maxTermMonths;
    if (minAmount > maxAmount || minTerm > maxTerm) {
      throw new BadRequestException(
        "min qiymat max qiymatdan katta bo'lishi mumkin emas",
      );
    }
    // Existing loans keep the rate they were signed with; only new applications see changes.
    await this.repo.update({ id }, next);
    return this.get(id);
  }

  /** Seeds a few products on an empty database so the API is usable out of the box. */
  async onApplicationBootstrap() {
    if ((await this.repo.count()) > 0) return;
    await this.repo.save([
      this.repo.create({
        name: 'Mikroqarz',
        annualRate: 36,
        minAmount: toTiyin(500_000),
        maxAmount: toTiyin(10_000_000),
        minTermMonths: 3,
        maxTermMonths: 12,
        penaltyRatePerDay: 0.1,
      }),
      this.repo.create({
        name: "Iste'mol krediti",
        annualRate: 28,
        minAmount: toTiyin(5_000_000),
        maxAmount: toTiyin(100_000_000),
        minTermMonths: 6,
        maxTermMonths: 36,
        penaltyRatePerDay: 0.05,
      }),
      this.repo.create({
        name: 'Avtokredit',
        annualRate: 24,
        minAmount: toTiyin(50_000_000),
        maxAmount: toTiyin(500_000_000),
        minTermMonths: 12,
        maxTermMonths: 60,
        penaltyRatePerDay: 0.05,
      }),
    ]);
  }
}
