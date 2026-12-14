import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, LessThan } from 'typeorm';
import { Clock } from '../common/clock.js';
import { toSom, toTiyin } from '../common/money.js';
import { env } from '../config/env.js';
import { LoanProductsService } from '../loan-products/loan-products.service.js';
import type { User } from '../users/user.entity.js';
import { UsersRepository } from '../users/users.repository.js';
import {
  InstallmentEntity,
  LoanEntity,
  PaymentEntity,
  type LoanStatus,
} from './loan.entities.js';
import {
  accruePenalties,
  allocatePayment,
  payoffQuote,
  remainingOf,
  waiveFutureInterest,
} from './loan-math.js';
import { loanDetail, loanSummary, paymentResponse } from './loans.mapper.js';
import type { Apply, ListQuery } from './loans.schemas.js';
import { buildAnnuitySchedule } from './schedule.js';

/** Serializes money-moving writes in this process (SQLite has one writer anyway). */
class Mutex {
  private tail: Promise<unknown> = Promise.resolve();
  run<T>(fn: () => Promise<T>): Promise<T> {
    const result = this.tail.then(fn, fn);
    this.tail = result.catch(() => undefined);
    return result;
  }
}

const OPEN_STATUSES: LoanStatus[] = ['PENDING', 'ACTIVE'];

@Injectable()
export class LoansService {
  private readonly logger = new Logger(LoansService.name);
  private readonly mutex = new Mutex();

  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly products: LoanProductsService,
    private readonly users: UsersRepository,
    private readonly clock: Clock,
  ) {}

  private get loans() {
    return this.ds.getRepository(LoanEntity);
  }

  // ---------- client side ----------

  /**
   * A loan application. Hard limits (product range, open-loan count) answer 4xx
   * and store nothing; a failed credit check is stored as REJECTED with the reason,
   * so the client and the admins see why.
   */
  async apply(user: User, body: Apply) {
    const product = await this.products.get(body.productId);
    const amount = toTiyin(body.amount);
    if (!product.active)
      throw new UnprocessableEntityException(
        'Bu kredit mahsuloti hozir faol emas',
      );
    if (amount < product.minAmount || amount > product.maxAmount) {
      throw new UnprocessableEntityException(
        `Summa ${toSom(product.minAmount)} – ${toSom(product.maxAmount)} so'm oralig'ida bo'lishi kerak`,
      );
    }
    if (
      body.termMonths < product.minTermMonths ||
      body.termMonths > product.maxTermMonths
    ) {
      throw new UnprocessableEntityException(
        `Muddat ${product.minTermMonths} – ${product.maxTermMonths} oy oralig'ida bo'lishi kerak`,
      );
    }

    const { monthlyPayment } = buildAnnuitySchedule(
      amount,
      product.annualRate,
      body.termMonths,
      this.clock.today(),
    );

    return this.mutex.run(async () => {
      const open = await this.loans.find({
        where: { userId: user.id, status: In(OPEN_STATUSES) },
      });
      if (open.length >= env.MAX_OPEN_LOANS) {
        throw new UnprocessableEntityException(
          `Bir vaqtda ${env.MAX_OPEN_LOANS} tadan ortiq ochiq kredit/ariza bo'lishi mumkin emas`,
        );
      }
      if (
        open.some((l) => l.status === 'PENDING' && l.productId === product.id)
      ) {
        throw new ConflictException(
          "Bu mahsulot bo'yicha ko'rib chiqilayotgan arizangiz bor",
        );
      }

      const reason = await this.creditCheck(user, open, monthlyPayment);
      const loan = await this.loans.save(
        this.loans.create({
          userId: user.id,
          productId: product.id,
          productName: product.name,
          annualRate: product.annualRate,
          penaltyRatePerDay: product.penaltyRatePerDay,
          principal: amount,
          termMonths: body.termMonths,
          monthlyPayment,
          status: reason ? 'REJECTED' : 'PENDING',
          decisionReason: reason,
          decidedAt: reason ? this.clock.now() : null,
        }),
      );
      this.logger.log(
        `Loan #${loan.id} applied by user #${user.id}: ${loan.status}`,
      );
      return loanSummary(loan);
    });
  }

  /** Automatic scoring. Returns the reason to reject, or null to send to an admin. */
  private async creditCheck(
    user: User,
    open: LoanEntity[],
    newMonthlyPayment: number,
  ): Promise<string | null> {
    const fresh = (await this.users.findById(user.id)) ?? user;
    const activeIds = open
      .filter((l) => l.status === 'ACTIVE')
      .map((l) => l.id);
    if (activeIds.length) {
      const overdue = await this.ds.getRepository(InstallmentEntity).count({
        where: {
          loanId: In(activeIds),
          status: In(['PENDING', 'OVERDUE']),
          dueDate: LessThan(this.clock.today()),
        },
      });
      if (overdue > 0) return "Muddati o'tgan to'lovlaringiz bor";
    }
    if (fresh.monthlyIncome <= 0) return "Oylik daromad ko'rsatilmagan";
    const load =
      open.reduce((s, l) => s + l.monthlyPayment, 0) + newMonthlyPayment;
    const limit = Math.floor((fresh.monthlyIncome * env.MAX_DTI_PERCENT) / 100);
    if (load > limit) {
      return `Oylik to'lovlar (${toSom(load)} so'm) daromadning ${env.MAX_DTI_PERCENT}% idan (${toSom(limit)} so'm) oshadi`;
    }
    return null;
  }

  async cancel(userId: number, loanId: number) {
    return this.mutex.run(async () => {
      const loan = await this.findOwned(userId, loanId);
      if (loan.status !== 'PENDING')
        throw new ConflictException(
          "Faqat ko'rib chiqilayotgan arizani bekor qilish mumkin",
        );
      const changes = {
        status: 'CANCELLED' as const,
        decidedAt: this.clock.now(),
      };
      await this.transition(this.ds.manager, loan, changes);
      return loanSummary(Object.assign(loan, changes));
    });
  }

  async listMine(userId: number) {
    const rows = await this.loans.find({
      where: { userId },
      order: { id: 'DESC' },
    });
    return rows.map(loanSummary);
  }

  async detail(loanId: number, userId?: number) {
    const loan =
      userId === undefined
        ? await this.findAny(loanId)
        : await this.findOwned(userId, loanId);
    const [installments, payments] = await Promise.all([
      this.ds.getRepository(InstallmentEntity).findBy({ loanId }),
      this.ds.getRepository(PaymentEntity).findBy({ loanId }),
    ]);
    return loanDetail(loan, installments, payments, this.clock.today());
  }

  /** A regular payment: oldest debt first (penalty → interest → principal). */
  async pay(
    user: User,
    loanId: number,
    amountSom: number,
    idempotencyKey?: string,
  ) {
    const amount = toTiyin(amountSom);
    return this.mutex.run(() =>
      this.ds.transaction(async (m) => {
        const loan = await this.findOwned(user.id, loanId, m);
        const replay = await this.replay(m, loanId, idempotencyKey, amount);
        if (replay) return replay;
        if (loan.status !== 'ACTIVE')
          throw new ConflictException('Kredit faol emas');
        const installments = await m
          .getRepository(InstallmentEntity)
          .findBy({ loanId });
        accruePenalties(
          installments,
          this.clock.today(),
          loan.penaltyRatePerDay,
        );

        const outstanding = installments.reduce(
          (s, i) => s + (i.status === 'PAID' ? 0 : remainingOf(i)),
          0,
        );
        if (amount > outstanding) {
          throw new BadRequestException(
            `To'lov summasi qolgan qarzdan (${toSom(outstanding)} so'm) oshmasligi kerak`,
          );
        }
        allocatePayment(installments, amount);
        return this.commitPayment(
          m,
          loan,
          user.id,
          installments,
          amount,
          'REGULAR',
          idempotencyKey,
        );
      }),
    );
  }

  async payoffQuote(userId: number, loanId: number) {
    const loan = await this.findOwned(userId, loanId);
    if (loan.status !== 'ACTIVE')
      throw new ConflictException('Kredit faol emas');
    const installments = await this.ds
      .getRepository(InstallmentEntity)
      .findBy({ loanId });
    accruePenalties(installments, this.clock.today(), loan.penaltyRatePerDay);
    const q = payoffQuote(installments, this.clock.today());
    return {
      loanId,
      payoffAmount: toSom(q.amount),
      waivedInterest: toSom(q.waivedInterest),
      asOf: this.clock.today(),
    };
  }

  /** Closes the loan today: future interest is waived (muddatidan oldin to'liq so'ndirish). */
  async payoff(user: User, loanId: number, idempotencyKey?: string) {
    return this.mutex.run(() =>
      this.ds.transaction(async (m) => {
        const loan = await this.findOwned(user.id, loanId, m);
        const replay = await this.replay(m, loanId, idempotencyKey);
        if (replay) return replay;
        if (loan.status !== 'ACTIVE')
          throw new ConflictException('Kredit faol emas');
        const installments = await m
          .getRepository(InstallmentEntity)
          .findBy({ loanId });
        const today = this.clock.today();
        accruePenalties(installments, today, loan.penaltyRatePerDay);
        const q = payoffQuote(installments, today);
        waiveFutureInterest(installments, q.currentNumber);
        const { rest } = allocatePayment(installments, q.amount);
        if (rest !== 0 || installments.some((i) => i.status !== 'PAID')) {
          throw new Error(
            `Payoff for loan #${loanId} did not close it (rest ${rest})`,
          );
        }
        return this.commitPayment(
          m,
          loan,
          user.id,
          installments,
          q.amount,
          'PAYOFF',
          idempotencyKey,
        );
      }),
    );
  }

  // ---------- admin side ----------

  async list(q: ListQuery) {
    const [rows, total] = await this.loans.findAndCount({
      where: {
        ...(q.status && { status: q.status }),
        ...(q.userId && { userId: q.userId }),
      },
      order: { id: 'DESC' },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return {
      items: rows.map(loanSummary),
      total,
      page: q.page,
      limit: q.limit,
    };
  }

  /** Approves and disburses: the schedule starts today. */
  async approve(adminId: number, loanId: number) {
    return this.mutex.run(() =>
      this.ds.transaction(async (m) => {
        const loan = await this.findAny(loanId, m);
        if (loan.status !== 'PENDING')
          throw new ConflictException(
            `Ariza holati ${loan.status}, tasdiqlab bo'lmaydi`,
          );
        const today = this.clock.today();
        const s = buildAnnuitySchedule(
          loan.principal,
          loan.annualRate,
          loan.termMonths,
          today,
        );
        await this.transition(m, loan, {
          status: 'ACTIVE',
          decidedBy: adminId,
          decidedAt: this.clock.now(),
          disbursedOn: today,
          monthlyPayment: s.monthlyPayment,
        });
        const repo = m.getRepository(InstallmentEntity);
        await repo.save(
          s.installments.map((i) =>
            repo.create({
              loanId,
              number: i.number,
              dueDate: i.dueDate,
              principal: i.principal,
              interest: i.interest,
            }),
          ),
        );
        this.logger.log(`Loan #${loanId} approved by admin #${adminId}`);
        return this.detailIn(m, loanId);
      }),
    );
  }

  async reject(adminId: number, loanId: number, reason: string) {
    return this.mutex.run(async () => {
      const loan = await this.findAny(loanId);
      if (loan.status !== 'PENDING')
        throw new ConflictException(
          `Ariza holati ${loan.status}, rad etib bo'lmaydi`,
        );
      const changes = {
        status: 'REJECTED' as const,
        decidedBy: adminId,
        decidedAt: this.clock.now(),
        decisionReason: reason,
      };
      await this.transition(this.ds.manager, loan, changes);
      return loanSummary(Object.assign(loan, changes));
    });
  }

  /** Daily job body: marks overdue installments and accrues penalties on every active loan. */
  async refreshOverdue() {
    const today = this.clock.today();
    return this.mutex.run(() =>
      this.ds.transaction(async (m) => {
        const repo = m.getRepository(InstallmentEntity);
        const due = await repo.findBy({
          status: In(['PENDING', 'OVERDUE']),
          dueDate: LessThan(today),
        });
        if (!due.length) return { updated: 0, asOf: today };
        const loans = await m
          .getRepository(LoanEntity)
          .findBy({ id: In([...new Set(due.map((i) => i.loanId))]) });
        const rate = new Map(loans.map((l) => [l.id, l.penaltyRatePerDay]));
        let updated = 0;
        for (const i of due) {
          const r = rate.get(i.loanId);
          if (r === undefined) continue;
          if (accruePenalties([i], today, r).length) {
            await repo.update(
              { id: i.id },
              { status: i.status, penalty: i.penalty },
            );
            updated++;
          }
        }
        return { updated, asOf: today };
      }),
    );
  }

  async stats() {
    const byStatus = await this.loans
      .createQueryBuilder('l')
      .select('l.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .addSelect('SUM(l.principal)', 'principal')
      .groupBy('l.status')
      .getRawMany<{
        status: LoanStatus;
        count: number | string;
        principal: number | string | null;
      }>();
    const open = await this.ds
      .getRepository(InstallmentEntity)
      .createQueryBuilder('i')
      .select(
        'SUM(i.principal - i.paidPrincipal + i.interest - i.paidInterest + i.penalty - i.paidPenalty)',
        'outstanding',
      )
      .addSelect(
        `SUM(CASE WHEN i.dueDate < :today THEN i.principal - i.paidPrincipal + i.interest - i.paidInterest + i.penalty - i.paidPenalty ELSE 0 END)`,
        'overdue',
      )
      .where('i.status != :paid', { paid: 'PAID', today: this.clock.today() })
      .getRawOne<{ outstanding: number | null; overdue: number | null }>();
    const paid = await this.ds
      .getRepository(PaymentEntity)
      .createQueryBuilder('p')
      .select('SUM(p.amount)', 'sum')
      .getRawOne<{ sum: number | null }>();
    return {
      loans: byStatus.map((r) => ({
        status: r.status,
        count: Number(r.count),
        principal: toSom(Number(r.principal ?? 0)),
      })),
      portfolioOutstanding: toSom(Number(open?.outstanding ?? 0)),
      portfolioOverdue: toSom(Number(open?.overdue ?? 0)),
      totalCollected: toSom(Number(paid?.sum ?? 0)),
    };
  }

  // ---------- helpers ----------

  private async findOwned(
    userId: number,
    loanId: number,
    m: EntityManager = this.ds.manager,
  ) {
    // Another user's loan is a 404, not a 403: its existence isn't revealed.
    const loan = await m
      .getRepository(LoanEntity)
      .findOneBy({ id: loanId, userId });
    if (!loan) throw new NotFoundException('Kredit topilmadi');
    return loan;
  }

  private async findAny(loanId: number, m: EntityManager = this.ds.manager) {
    const loan = await m.getRepository(LoanEntity).findOneBy({ id: loanId });
    if (!loan) throw new NotFoundException('Kredit topilmadi');
    return loan;
  }

  /** Writes a state change only if nobody changed the loan since it was read. */
  private async transition(
    m: EntityManager,
    loan: LoanEntity,
    changes: Partial<LoanEntity>,
  ) {
    const res = await m
      .getRepository(LoanEntity)
      .update(
        { id: loan.id, version: loan.version },
        { ...changes, version: loan.version + 1 },
      );
    if (!res.affected)
      throw new ConflictException(
        "Kredit boshqa so'rov tomonidan o'zgartirildi, qayta urinib ko'ring",
      );
  }

  private async replay(
    m: EntityManager,
    loanId: number,
    key: string | undefined,
    amount?: number,
  ) {
    if (!key) return null;
    const prev = await m
      .getRepository(PaymentEntity)
      .findOneBy({ loanId, idempotencyKey: key });
    if (!prev) return null;
    if (amount !== undefined && prev.amount !== amount) {
      throw new UnprocessableEntityException(
        'Bu Idempotency-Key boshqa summa bilan ishlatilgan',
      );
    }
    return {
      payment: paymentResponse(prev),
      loan: await this.detailIn(m, loanId),
      replayed: true,
    };
  }

  private async commitPayment(
    m: EntityManager,
    loan: LoanEntity,
    userId: number,
    installments: InstallmentEntity[],
    amount: number,
    kind: 'REGULAR' | 'PAYOFF',
    idempotencyKey?: string,
  ) {
    const now = this.clock.now();
    const repo = m.getRepository(InstallmentEntity);
    for (const i of installments) {
      if (i.status === 'PAID' && !i.paidAt) i.paidAt = now;
    }
    await repo.save(installments);
    const payment = await m.getRepository(PaymentEntity).save(
      m.getRepository(PaymentEntity).create({
        loanId: loan.id,
        userId,
        amount,
        kind,
        idempotencyKey: idempotencyKey ?? null,
      }),
    );
    const closed = installments.every((i) => i.status === 'PAID');
    await this.transition(
      m,
      loan,
      closed ? { status: 'CLOSED', closedAt: now } : {},
    );
    if (closed) this.logger.log(`Loan #${loan.id} closed`);
    return {
      payment: paymentResponse(payment),
      loan: await this.detailIn(m, loan.id),
      replayed: false,
    };
  }

  private async detailIn(m: EntityManager, loanId: number) {
    const [loan, installments, payments] = await Promise.all([
      this.findAny(loanId, m),
      m.getRepository(InstallmentEntity).findBy({ loanId }),
      m.getRepository(PaymentEntity).findBy({ loanId }),
    ]);
    return loanDetail(loan, installments, payments, this.clock.today());
  }
}
