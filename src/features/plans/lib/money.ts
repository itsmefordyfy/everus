import { currencySymbolOf, formatAmount } from '@/lib/currencies';
import { sanitizeNumeric } from '@/lib/numeric';

/**
 * Plan budgets: whole minor units (cents) in the row, never floats. Typed amounts are parsed from the text as digits,
 * so "19.99" is 1999 exactly (no 19.989999 rounding), and shown with the phone's own currency format.
 */

/** Cents from what was typed ("1,250.5" → 125050), or null for nothing or no amount. More than two decimals round half up. */
export function parseMoney(text: string): number | null {
  const clean = sanitizeNumeric(text.trim(), 'decimal');
  if (clean === '' || clean === '.') return null;
  const [whole, fraction = ''] = clean.split('.');
  const wholeCents = Number(whole || '0') * 100;
  const two = Number((fraction + '00').slice(0, 2));
  const roundUp = fraction.length > 2 && Number(fraction[2]) >= 5 ? 1 : 0;
  const cents = wholeCents + two + roundUp;
  return Number.isSafeInteger(cents) ? cents : null;
}

/** The text a stored amount is edited as ("1250", "1250.5" → "1250.50"); empty for none. */
export function centsToInput(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return '';
  const whole = Math.floor(cents / 100);
  const rest = cents % 100;
  return rest === 0 ? String(whole) : `${whole}.${String(rest).padStart(2, '0')}`;
}

/** A valid ISO 4217 code ("PHP"), or null. */
export function normalizeCurrency(code: string | null | undefined): string | null {
  const upper = (code ?? '').trim().toUpperCase();
  return /^[A-Z]{3}$/.test(upper) ? upper : null;
}

/**
 * An amount in its currency ("₱1,250", "$19.99", "A$80"). Whole amounts drop the ".00". The symbol follows the app's
 * one rule (`currencySymbolOf`: a bare "$" only for US dollars, never "US$"; owner, 2026-11-23) and the number the
 * phone's grouping. A currency Intl doesn't know still shows, as "XYZ 12.50".
 */
export function formatMoney(cents: number, currency: string, locale?: string): string {
  return formatAmount(cents / 100, currency, cents % 100 === 0 ? 0 : 2, locale);
}

/** The currency's symbol for a field's suffix ("$", "A$", "₱"); the code when there's no symbol. */
export function currencySymbol(currency: string): string {
  return currencySymbolOf(currency);
}
