import { AppError } from './AppError.js';

/**
 * Normalizes a phone number to international digits-only format (no leading + or 00).
 * Defaults local Somali 9-digit mobile numbers (e.g. 615001234 or 0615001234) to 252615001234.
 */
export function normalizePhone(raw: string, defaultCountryCode = '252'): string {
  const cleaned = raw.trim().replace(/[\s\-().]/g, '');
  let digits = cleaned.replace(/^\+/, '');
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  digits = digits.replace(/\D/g, '');

  // Handle Somali local formats like 0615001234 (10 digits starting with 0) or 615001234 (9 digits)
  if (digits.length === 10 && digits.startsWith('0')) {
    digits = defaultCountryCode + digits.slice(1);
  } else if (digits.length === 9 && /^[679]/.test(digits)) {
    digits = defaultCountryCode + digits;
  }

  if (digits.length < 8 || digits.length > 15) {
    throw new AppError(
      400,
      'INVALID_PHONE',
      'Please enter a valid phone number with country code (e.g. +252 61 500 1234).'
    );
  }

  return digits;
}

export function formatPhoneWithPlus(normalizedDigits: string): string {
  return `+${normalizedDigits}`;
}
