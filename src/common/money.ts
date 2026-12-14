/**
 * Money is stored and computed in tiyin (1 so'm = 100 tiyin) as integers,
 * so rounding never drifts. The API speaks so'm with up to 2 decimals.
 */
export const toTiyin = (som: number): number => Math.round(som * 100);
export const toSom = (tiyin: number): number => Math.round(tiyin) / 100;

/** TypeORM transformer: bigint columns come back as strings on some drivers. */
export const bigintTransformer = {
  to: (value: number | null | undefined) => value,
  from: (value: string | number | null) =>
    value === null ? null : Number(value),
};
