import { describe, expect, it } from 'vitest';
import {
  describeUserAgent,
  formatDate,
  formatDateTime,
  formatPhone,
  formatTime,
  initials,
  timeZoneLabel,
} from '@/lib/format';

const AT = '2026-12-17T15:45:00.000Z';

describe('dates and times', () => {
  it('formats dates as 17 Dec 2026', () => {
    expect(formatDate(AT)).toBe('17 Dec 2026');
  });

  it('formats times in Monrovia time by default', () => {
    expect(formatTime(AT)).toBe('3:45 PM (Monrovia time)');
    expect(formatDateTime(AT)).toBe('17 Dec 2026, 3:45 PM (Monrovia time)');
  });

  it("uses the person's time zone and names it", () => {
    expect(formatTime(AT, 'Africa/Lagos')).toBe('4:45 PM (Lagos time)');
    expect(formatTime(AT, 'America/New_York')).toBe('10:45 AM (New York time)');
    expect(formatTime(AT, 'UTC')).toBe('3:45 PM (UTC)');
  });

  it('falls back to Monrovia for an unknown zone', () => {
    expect(formatTime(AT, 'Mars/Olympus')).toBe('3:45 PM (Monrovia time)');
  });

  it('labels zones by their city', () => {
    expect(timeZoneLabel('Africa/Monrovia')).toBe('Monrovia time');
    expect(timeZoneLabel('America/Argentina/Buenos_Aires')).toBe('Buenos Aires time');
  });
});

describe('formatPhone', () => {
  it('groups Liberian mobile numbers', () => {
    expect(formatPhone('+231770000000')).toBe('+231 77 000 0000');
    expect(formatPhone('+231886123456')).toBe('+231 88 612 3456');
  });

  it('leaves other numbers as stored', () => {
    expect(formatPhone('+2341234567890')).toBe('+2341234567890');
    expect(formatPhone('+23177000000')).toBe('+23177000000');
  });
});

describe('describeUserAgent', () => {
  it.each([
    [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0',
      'Edge on Windows',
    ],
    [
      'Mozilla/5.0 (Linux; Android 14; SM-A145F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36',
      'Chrome on Android',
    ],
    [
      'Mozilla/5.0 (Linux; Android 13; TECNO KI5k) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36 OPR/80.0.0.0',
      'Opera on Android',
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
      'Safari on iOS',
    ],
    [
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
      'Safari on macOS',
    ],
    [
      'Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0',
      'Firefox on Linux',
    ],
    [
      'Mozilla/5.0 (Linux; Android 12; SAMSUNG SM-A125F) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36',
      'Samsung Internet on Android',
    ],
    ['curl/8.9.1', 'curl'],
    [null, 'Unknown device'],
    ['something else', 'Unknown device'],
  ])('%s → %s', (userAgent, expected) => {
    expect(describeUserAgent(userAgent)).toBe(expected);
  });
});

describe('initials', () => {
  it.each([
    ["Kollie's Cookshop", 'KC'],
    ["Sample: Mamie's Tailoring", 'MT'],
    ['Rogers', 'R'],
    ['  Paynesville   Youth   Choir ', 'PC'],
    ['🎉', '?'],
  ])('%s → %s', (name, expected) => {
    expect(initials(name)).toBe(expected);
  });
});
