const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  SOS: 'Sh',
  KES: 'KSh',
  ETB: 'Br',
  AED: 'AED ',
  SAR: 'SAR ',
};

export function formatMoney(amountMinor: number | undefined | null, currency = 'USD', minorDigits = 2): string {
  const safe = typeof amountMinor === 'number' && Number.isFinite(amountMinor) ? Math.trunc(amountMinor) : 0;
  const code = currency.toUpperCase();
  const symbol = CURRENCY_SYMBOLS[code] ?? `${code} `;
  const isNegative = safe < 0;
  const absBig = BigInt(Math.abs(safe));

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

export function parseMoneyInputToMinor(raw: string, minorDigits = 2): number | null {
  const cleaned = raw.trim().replace(/,/g, '');
  if (!cleaned) return null;
  const pattern =
    minorDigits === 0 ? /^\d+$/ : new RegExp(`^\\d+(?:\\.\\d{1,${minorDigits}})?$`);
  if (!pattern.test(cleaned)) return null;
  const [wholePart, fracPart = ''] = cleaned.split('.');
  const paddedFrac = fracPart.padEnd(minorDigits, '0');
  const parsed = BigInt(wholePart + paddedFrac);
  if (parsed > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  return Number(parsed);
}

export function minorToInputString(amountMinor: number, minorDigits = 2): string {
  const absBig = BigInt(Math.max(0, Math.trunc(amountMinor)));
  if (minorDigits === 0) return absBig.toString();
  const divisor = BigInt(10 ** minorDigits);
  const whole = absBig / divisor;
  const frac = (absBig % divisor).toString().padStart(minorDigits, '0');
  return `${whole.toString()}.${frac}`;
}
