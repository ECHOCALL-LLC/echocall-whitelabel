import {
  formatIssues,
  isInternationalNumber,
  parseRecipientLines,
  parseRecipients,
  serviceIssues,
} from './campaign-recipients';

describe('parseRecipients', () => {
  it('reads one number per line', () => {
    expect(parseRecipients('+4930111\n+4930222')).toEqual([
      { phoneNumber: '+4930111' },
      { phoneNumber: '+4930222' },
    ]);
  });

  it('keeps the name behind the separator', () => {
    expect(parseRecipients('+4930111, Maria Beispiel')).toEqual([
      { phoneNumber: '+4930111', name: 'Maria Beispiel' },
    ]);
  });

  it('accepts what spreadsheets export', () => {
    expect(parseRecipients('+4930111;Maria\n+4930222\tJan')).toEqual([
      { phoneNumber: '+4930111', name: 'Maria' },
      { phoneNumber: '+4930222', name: 'Jan' },
    ]);
  });

  it('drops empty lines and lines without a number', () => {
    expect(parseRecipients('+4930111\n\n   \n, Ohne Nummer\n')).toEqual([{ phoneNumber: '+4930111' }]);
  });

  it('survives the line endings a Windows editor writes', () => {
    expect(parseRecipients('+4930111\r\n+4930222')).toEqual([
      { phoneNumber: '+4930111' },
      { phoneNumber: '+4930222' },
    ]);
  });
});

describe('parseRecipientLines', () => {
  it('remembers the line of the text area each recipient came from', () => {
    expect(parseRecipientLines('+4930111\n\n+4930222, Jan')).toEqual([
      { line: 1, recipient: { phoneNumber: '+4930111' } },
      { line: 3, recipient: { phoneNumber: '+4930222', name: 'Jan' } },
    ]);
  });
});

describe('isInternationalNumber', () => {
  it('accepts numbers of any country with plus and country code, as people type them', () => {
    for (const number of [
      '+4930123456',
      '+49 30 1234567',
      '+1 (212) 555-0100',
      '+44 20 7946 0958',
      '+971 4 123 4567',
    ]) {
      expect(isInternationalNumber(number), number).toBe(true);
    }
  });

  it('refuses national and malformed numbers', () => {
    for (const number of [
      '030 1234567',
      '0049301234567',
      '+0301234567',
      '+4930',
      'Maria',
      '+49 30 1234567 ext 5',
    ]) {
      expect(isInternationalNumber(number), number).toBe(false);
    }
  });
});

describe('formatIssues', () => {
  it('names the lines whose number lacks the international format', () => {
    const lines = parseRecipientLines('+4930111222\n030 1234567, Maria\n\n0170 1234567');
    expect(formatIssues(lines)).toEqual([
      { line: 2, number: '030 1234567', reason: 'format' },
      { line: 4, number: '0170 1234567', reason: 'format' },
    ]);
  });
});

describe('serviceIssues', () => {
  it('maps the rows the service refused back to the lines of the text area', () => {
    const lines = parseRecipientLines('+4930111222\n\n+49 900 1234567, Gewinnspiel');
    const details = [{ row: 2, number: '+49 900 1234567', code: 'number_blocked' }];
    expect(serviceIssues(details, lines)).toEqual([
      { line: 3, number: '+49 900 1234567', reason: 'blocked' },
    ]);
  });

  it('reads anything that is not a list of rows as no issues', () => {
    const lines = parseRecipientLines('+4930111222');
    expect(serviceIssues(undefined, lines)).toEqual([]);
    expect(serviceIssues([null, 'row 1', { row: 'x' }], lines)).toEqual([]);
  });
});
