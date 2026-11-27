/**
 * Every currency a person can pick (owner, 2026-11-23: "support all currencies, a selection, not typing"). The codes are a
 * bundled ISO 4217 list of the currencies in use (Hermes may not have `Intl.supportedValuesOf`), and the names come from
 * the phone's `Intl.DisplayNames` when it has them, else the code. Pure.
 */

/** ISO 4217 active currency codes (funds and precious-metal codes left out). */
export const CURRENCY_CODES: readonly string[] = [
  'AED', 'AFN', 'ALL', 'AMD', 'ANG', 'AOA', 'ARS', 'AUD', 'AWG', 'AZN', 'BAM', 'BBD', 'BDT', 'BGN', 'BHD', 'BIF', 'BMD', 'BND',
  'BOB', 'BRL', 'BSD', 'BTN', 'BWP', 'BYN', 'BZD', 'CAD', 'CDF', 'CHF', 'CLP', 'CNY', 'COP', 'CRC', 'CUP', 'CVE', 'CZK', 'DJF',
  'DKK', 'DOP', 'DZD', 'EGP', 'ERN', 'ETB', 'EUR', 'FJD', 'FKP', 'GBP', 'GEL', 'GHS', 'GIP', 'GMD', 'GNF', 'GTQ', 'GYD', 'HKD',
  'HNL', 'HTG', 'HUF', 'IDR', 'ILS', 'INR', 'IQD', 'IRR', 'ISK', 'JMD', 'JOD', 'JPY', 'KES', 'KGS', 'KHR', 'KMF', 'KPW', 'KRW',
  'KWD', 'KYD', 'KZT', 'LAK', 'LBP', 'LKR', 'LRD', 'LSL', 'LYD', 'MAD', 'MDL', 'MGA', 'MKD', 'MMK', 'MNT', 'MOP', 'MRU', 'MUR',
  'MVR', 'MWK', 'MXN', 'MYR', 'MZN', 'NAD', 'NGN', 'NIO', 'NOK', 'NPR', 'NZD', 'OMR', 'PAB', 'PEN', 'PGK', 'PHP', 'PKR', 'PLN',
  'PYG', 'QAR', 'RON', 'RSD', 'RUB', 'RWF', 'SAR', 'SBD', 'SCR', 'SDG', 'SEK', 'SGD', 'SHP', 'SLE', 'SOS', 'SRD', 'SSP', 'STN',
  'SVC', 'SYP', 'SZL', 'THB', 'TJS', 'TMT', 'TND', 'TOP', 'TRY', 'TTD', 'TWD', 'TZS', 'UAH', 'UGX', 'USD', 'UYU', 'UZS', 'VES',
  'VND', 'VUV', 'WST', 'XAF', 'XCD', 'XCG', 'XOF', 'XPF', 'YER', 'ZAR', 'ZMW', 'ZWG',
];

const CODE = /^[A-Z]{3}$/;

let names: { of: (code: string) => string | undefined } | null | undefined;

/** The currency's English name ("Philippine peso"), or the code when the phone has no names. */
export function currencyName(code: string): string {
  if (names === undefined) {
    try {
      names = new Intl.DisplayNames(['en'], { type: 'currency' });
    } catch {
      names = null;
    }
  }
  try {
    const name = names?.of(code);
    return name && name !== code ? name.charAt(0).toUpperCase() + name.slice(1) : code;
  } catch {
    return code;
  }
}

/**
 * The list in the order a person reaches for: `first` (the phone's currency, then the ones the couple used lately, deduped),
 * then every other code alphabetically. A code not in the bundled list (a newer one already used) still appears.
 */
export function orderedCurrencies(first: readonly (string | null | undefined)[], all: readonly string[] = CURRENCY_CODES): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of [...first, ...[...all].sort()]) {
    const code = (raw ?? '').toUpperCase();
    if (!CODE.test(code) || seen.has(code)) continue;
    seen.add(code);
    out.push(code);
  }
  return out;
}

const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

/**
 * Currencies matching what was typed, by code or name ("php", "peso", "euro"): an exact code first, then codes starting
 * with it, then names containing every word; the given order is kept inside each group. Empty search: everything.
 */
export function searchCurrencies(query: string, list: readonly string[], nameOf: (code: string) => string = currencyName): string[] {
  const q = fold(query);
  if (q === '') return [...list];
  const words = q.split(/\s+/).filter(Boolean);
  const exact: string[] = [];
  const prefix: string[] = [];
  const named: string[] = [];
  for (const code of list) {
    const lower = code.toLowerCase();
    if (lower === q) exact.push(code);
    else if (lower.startsWith(q)) prefix.push(code);
    else {
      const name = fold(nameOf(code));
      if (words.every((word) => name.includes(word))) named.push(code);
    }
  }
  return [...exact, ...prefix, ...named];
}

/**
 * The symbol EverUs shows for a currency, the same on every phone (owner, 2026-11-23): a bare "$" for US dollars only,
 * every other dollar marked ("A$", "CA$", "NZ$"), "€", "₱", "¥", or the code when there's no symbol ("CHF"). Read from
 * the en-US format, where only the US dollar is a bare "$". Hermes has no `formatToParts` and ignores
 * `currencyDisplay: 'narrowSymbol'`, which is how "USD" and "US$" reached the screen before: the symbol is the
 * formatted zero with its digits and spaces taken out.
 */
export function currencySymbolOf(code: string): string {
  try {
    const zero = new Intl.NumberFormat('en-US', { style: 'currency', currency: code, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(0);
    return zero.replace(/[\p{Nd}\s  ‎‏؜-]/gu, '') || code;
  } catch {
    return code;
  }
}

/**
 * An amount with its symbol: the symbol first, then the number in the phone's own grouping ("A$1,250", "$19.99",
 * "CHF 12.50" with a space after a symbol made of letters), a minus before both.
 */
export function formatAmount(amount: number, code: string, fractionDigits: number, locale?: string): string {
  const options = { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits };
  let number: string;
  try {
    number = new Intl.NumberFormat(locale, options).format(Math.abs(amount));
  } catch {
    number = Math.abs(amount).toFixed(fractionDigits);
  }
  const symbol = currencySymbolOf(code);
  const gap = /\p{L}$/u.test(symbol) ? ' ' : '';
  return `${amount < 0 ? '-' : ''}${symbol}${gap}${number}`;
}

/** How a currency reads in a picker row: "PHP · Philippine peso ₱" (no symbol when it's just the code again). */
export function currencyLabel(code: string): string {
  const symbol = currencySymbolOf(code);
  const name = currencyName(code);
  return [code, name !== code ? name : null].filter(Boolean).join(' · ') + (symbol !== code ? ` ${symbol}` : '');
}
