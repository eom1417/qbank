import { describe, expect, it } from 'vitest';
import { datesIn } from '../../../src/web/platform/i18n/dates.js';

const thisYear = new Date().getFullYear();

describe('dates as screens write them', () => {
  it('puts the day first and leaves the current year out', () => {
    expect(datesIn('en').day(`${thisYear}-12-05T12:00:00Z`)).toBe('5 Dec');
    expect(datesIn('en').day('2019-12-05T12:00:00Z')).toBe('5 Dec 2019');
  });

  it('writes Arabic months with Western digits', () => {
    expect(datesIn('ar').day('2019-12-05T12:00:00Z')).toMatch(/^5 ديسمبر 2019$/);
    expect(datesIn('ar').moment(`${thisYear}-12-05T12:00:00Z`)).toContain('،');
  });

  it("keeps the server's calendar day in every time zone", () => {
    expect(datesIn('en').calendarDay('2026-12-21')).toBe('21 Dec');
    expect(datesIn('en').weekday('2026-12-21', 'short')).toBe('Mon');
  });
});
