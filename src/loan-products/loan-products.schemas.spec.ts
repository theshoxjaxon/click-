import {
  createProductSchema,
  updateProductSchema,
} from './loan-products.schemas.js';

const valid = {
  name: 'Mikroqarz',
  annualRate: 36,
  minAmount: 500_000,
  maxAmount: 10_000_000,
  minTermMonths: 3,
  maxTermMonths: 12,
};

describe('loan product schemas', () => {
  it('fills defaults on create', () => {
    const p = createProductSchema.parse(valid);
    expect(p.penaltyRatePerDay).toBe(0.1);
    expect(p.active).toBe(true);
  });

  it('rejects min above max on create', () => {
    expect(
      createProductSchema.safeParse({ ...valid, minAmount: 20_000_000 })
        .success,
    ).toBe(false);
  });

  it('leaves missing fields out on update, so PATCH does not reset them', () => {
    expect(updateProductSchema.parse({ name: 'Yangi' })).toEqual({
      name: 'Yangi',
    });
  });
});
