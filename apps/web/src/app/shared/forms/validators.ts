import type { ValidatorFn } from '@angular/forms';

export const hexColorValidator: ValidatorFn = (control) =>
  control.value === '' || /^#[0-9a-fA-F]{6}$/.test(String(control.value)) ? null : { hexColor: true };

/** Accepts an empty value or an absolute http(s) address. */
export const urlValidator: ValidatorFn = (control) => {
  const value = String(control.value ?? '').trim();
  if (value === '') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? null : { url: true };
  } catch {
    return { url: true };
  }
};

/**
 * Accepts an empty value or a number in international notation. Telephony
 * takes nothing else, and finding that out from the carrier costs a round
 * trip and a confusing message.
 */
export const phoneNumberValidator: ValidatorFn = (control) => {
  const value = String(control.value ?? '').trim();
  if (value === '') return null;
  return /^\+[1-9]\d{6,14}$/.test(value) ? null : { phoneNumber: true };
};

/**
 * Drops what people type around a number: spaces, dashes, dots, slashes and
 * brackets. The service drops them too before it dials.
 */
export function compactNumber(value: string): string {
  return value.trim().replace(/[\s\-.()/]/g, '');
}

/**
 * The rule the service applies to every number it dials, single calls and
 * campaigns alike: a plus, the country code and the number, 8 to 15 digits,
 * in any country. Which numbers are blocked (premium-rate, service numbers)
 * only the service knows; it names them when it refuses one.
 */
export function isInternationalNumber(value: string): boolean {
  return /^\+[1-9]\d{7,14}$/.test(compactNumber(value));
}

/** Accepts an empty value or a number the service can dial, written with or without spaces. */
export const callableNumberValidator: ValidatorFn = (control) => {
  const value = String(control.value ?? '').trim();
  if (value === '') return null;
  return isInternationalNumber(value) ? null : { phoneNumber: true };
};

/** Accepts an empty value or a whole number above zero. For identifiers. */
export const integerValidator: ValidatorFn = (control) => {
  const value = control.value;
  if (value === '' || value === null || value === undefined) return null;
  return /^\d+$/.test(String(value)) && Number(value) > 0 ? null : { positiveInteger: true };
};

/**
 * Accepts an empty value or a whole number from zero up. Allowances need the
 * zero: a plan that includes none of a service says so with a zero, while an
 * empty field means no limit at all.
 */
export const allowanceValidator: ValidatorFn = (control) => {
  const value = control.value;
  if (value === '' || value === null || value === undefined) return null;
  return /^\d+$/.test(String(value)) ? null : { integer: true };
};

/** A whole number a mail server can listen on, 1 to 65535. Empty counts as missing, which `required` reports. */
export const portValidator: ValidatorFn = (control) => {
  const value = control.value;
  if (value === '' || value === null || value === undefined) return null;
  const port = Number(value);
  return Number.isInteger(port) && port >= 1 && port <= 65535 ? null : { port: true };
};
