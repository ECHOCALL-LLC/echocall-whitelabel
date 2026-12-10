/** One person a campaign calls. */
export interface ParsedRecipient {
  phoneNumber: string;
  name?: string;
}

/** A recipient together with the line of the text area it came from, counted from 1. */
export interface RecipientLine {
  line: number;
  recipient: ParsedRecipient;
}

/**
 * Why a recipient cannot be called: `format` when the number is not in
 * international format, `blocked` for premium-rate and other service numbers
 * the service refuses.
 */
export interface RecipientIssue {
  line: number;
  number: string;
  reason: 'format' | 'blocked';
}

/**
 * Reads the recipient list a customer pasted into the text area. One recipient
 * per line, either just the number or "number, name". Separators may be commas,
 * semicolons or tabs, because that is what spreadsheets export. Empty lines and
 * lines without a number are dropped rather than sent to the hub.
 */
export function parseRecipientLines(raw: string): RecipientLine[] {
  const lines: RecipientLine[] = [];
  raw.split(/\r?\n/).forEach((text, index) => {
    const [rawNumber, ...rest] = text.split(/[,;\t]/);
    const phoneNumber = (rawNumber ?? '').trim();
    if (!phoneNumber) return;
    const name = rest.join(' ').trim();
    lines.push({ line: index + 1, recipient: name ? { phoneNumber, name } : { phoneNumber } });
  });
  return lines;
}

export function parseRecipients(raw: string): ParsedRecipient[] {
  return parseRecipientLines(raw).map((entry) => entry.recipient);
}

const E164 = /^\+[1-9]\d{7,14}$/;

/**
 * The format rule the service applies to every campaign number: a plus, the
 * country code and the number, 8 to 15 digits, in any country. Spaces, dashes,
 * dots, slashes and brackets are allowed because the service drops them.
 * Which numbers are blocked (premium-rate, service numbers) only the service
 * knows; it names them when the campaign is created.
 */
export function isInternationalNumber(phoneNumber: string): boolean {
  return E164.test(phoneNumber.trim().replace(/[\s\-.()/]/g, ''));
}

/** Lines whose number is not in international format, in list order. */
export function formatIssues(lines: readonly RecipientLine[]): RecipientIssue[] {
  return lines
    .filter((entry) => !isInternationalNumber(entry.recipient.phoneNumber))
    .map((entry) => ({ line: entry.line, number: entry.recipient.phoneNumber, reason: 'format' as const }));
}

/**
 * Maps the `details` of a 400 `invalid_recipients` back to the lines of the
 * text area. The service counts rows of the list it received from 1, and that
 * list is `lines` in the same order, so row 3 is the third recipient, which
 * can sit on a later line when the customer left blank lines in between.
 */
export function serviceIssues(details: unknown, lines: readonly RecipientLine[]): RecipientIssue[] {
  if (!Array.isArray(details)) return [];
  const issues: RecipientIssue[] = [];
  for (const item of details as unknown[]) {
    if (!item || typeof item !== 'object') continue;
    const { row, number, code } = item as { row?: unknown; number?: unknown; code?: unknown };
    if (typeof row !== 'number') continue;
    const entry = lines[row - 1];
    issues.push({
      line: entry?.line ?? row,
      number: entry?.recipient.phoneNumber ?? (typeof number === 'string' ? number : ''),
      reason: code === 'number_blocked' ? 'blocked' : 'format',
    });
  }
  return issues;
}
