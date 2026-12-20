import { AppError } from './AppError.js';

export const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  SOS: 'Sh',
  KES: 'KSh',
  ETB: 'Br',
  AED: 'AED ',
  SAR: 'SAR ',
};

export function assertMinorInteger(value: unknown, fieldName = 'amountMinor'): asserts value is number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) {
    throw new AppError(
      400,
      'INVALID_MONEY_AMOUNT',
      `${fieldName} must be a safe integer in minor currency units.`
    );
  }
}

export function assertPositiveMinorInteger(value: unknown, fieldName = 'amountMinor'): asserts value is number {
  assertMinorInteger(value, fieldName);
  if (value <= 0) {
    throw new AppError(
      400,
      'INVALID_MONEY_AMOUNT',
      `${fieldName} must be greater than zero.`
    );
  }
}

export function assertNonNegativeMinorInteger(value: unknown, fieldName = 'amountMinor'): asserts value is number {
  assertMinorInteger(value, fieldName);
  if (value < 0) {
    throw new AppError(
      400,
      'INVALID_MONEY_AMOUNT',
      `${fieldName} cannot be negative.`
    );
  }
}

/**
 * Pure string/BigInt formatting — never uses floating-point division.
 */
export function formatMinorUnits(amountMinor: number, currency = 'USD', minorDigits = 2): string {
  assertMinorInteger(amountMinor, 'amountMinor');
  const code = currency.toUpperCase();
  const symbol = CURRENCY_SYMBOLS[code] ?? `${code} `;
  const isNegative = amountMinor < 0;
  const absBig = BigInt(Math.abs(amountMinor));

  if (minorDigits === 0) {
    const grouped = absBig.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return `${isNegative ? '-' : ''}${symbol}${grouped}`;
  }

  const divisor = BigInt(10 ** minorDigits);
  const whole = absBig / divisor;
  const frac = (absBig % divisor).toString().padStart(minorDigits, '0');
  const groupedWhole = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${isNegative ? '-' : ''}${symbol}${groupedWhole}.${frac}`;
}

/**
 * Formats integer minor units as a plain decimal string (e.g. 1050 -> "10.50") for Excel/numeric outputs.
 */
export function minorUnitsToPlainDecimal(amountMinor: number, minorDigits = 2): string {
  assertMinorInteger(amountMinor, 'amountMinor');
  const isNegative = amountMinor < 0;
  const absBig = BigInt(Math.abs(amountMinor));
  if (minorDigits === 0) return `${isNegative ? '-' : ''}${absBig.toString()}`;
  const divisor = BigInt(10 ** minorDigits);
  const whole = absBig / divisor;
  const frac = (absBig % divisor).toString().padStart(minorDigits, '0');
  return `${isNegative ? '-' : ''}${whole.toString()}.${frac}`;
}

/**
 * Parses a decimal string like "10.50" strictly via string manipulation into integer minor units (1050).
 */
export function parseDecimalToMinorUnits(input: string, minorDigits = 2): number {
  const cleaned = input.trim().replace(/,/g, '');
  const pattern =
    minorDigits === 0 ? /^\d+$/ : new RegExp(`^\\d+(?:\\.\\d{1,${minorDigits}})?$`);
  if (!pattern.test(cleaned)) {
    throw new AppError(
      400,
      'INVALID_MONEY_STRING',
      `Invalid monetary amount format. Up to ${minorDigits} decimal places allowed.`
    );
  }
  const [wholePart, fracPart = ''] = cleaned.split('.');
  const paddedFrac = fracPart.padEnd(minorDigits, '0');
  const parsed = BigInt(wholePart + paddedFrac);
  if (parsed > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new AppError(400, 'AMOUNT_TOO_LARGE', 'Monetary amount exceeds safe integer range.');
  }
  return Number(parsed);
}

/**
 * Calculates integer basis-point percentage (returns whole integer percent rounded half-up, e.g. 67 for 66.67%).
 */
export function integerPercent(numerator: number, denominator: number): number {
  if (denominator <= 0 || numerator <= 0) return 0;
  const scaled = (BigInt(numerator) * 100n + BigInt(denominator) / 2n) / BigInt(denominator);
  return Math.min(100, Number(scaled));
}

/**
 * Period change percentage rounded to 1 decimal place using BigInt integer math (returns number like 12.5 or -8.3).
 */
export function periodChangePercent(current: number, previous: number): number | null {
  if (previous === 0) {
    return current === 0 ? 0 : null;
  }
  const diff = BigInt(current - previous);
  const tenths = (diff * 1000n) / BigInt(Math.abs(previous));
  return Number(tenths) / 10;
}
