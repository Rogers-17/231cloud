/**
 * Display formats from docs/CONVENTIONS.md §6: dates `17 Dec 2026`, times
 * `3:45 PM (Monrovia time)`, phones `+231 77 000 0000`.
 */

export const DEFAULT_TIME_ZONE = 'Africa/Monrovia';

function safeZone(timeZone: string): string {
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone });
    return timeZone;
  } catch {
    return DEFAULT_TIME_ZONE;
  }
}

/** `17 Dec 2026` */
export function formatDate(iso: string, timeZone = DEFAULT_TIME_ZONE): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: safeZone(timeZone),
  }).format(new Date(iso));
}

/** `Monrovia time`, `Lagos time`, `UTC`. */
export function timeZoneLabel(timeZone: string): string {
  if (timeZone === 'UTC' || timeZone === 'Etc/UTC') return 'UTC';
  const city = timeZone.split('/').pop() ?? timeZone;
  return `${city.replaceAll('_', ' ')} time`;
}

/** `3:45 PM (Monrovia time)` */
export function formatTime(iso: string, timeZone = DEFAULT_TIME_ZONE): string {
  const zone = safeZone(timeZone);
  const time = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: zone,
  }).format(new Date(iso));
  return `${time} (${timeZoneLabel(zone)})`;
}

/** `17 Dec 2026, 3:45 PM (Monrovia time)` */
export function formatDateTime(iso: string, timeZone = DEFAULT_TIME_ZONE): string {
  return `${formatDate(iso, timeZone)}, ${formatTime(iso, timeZone)}`;
}

/** `+231770000000` → `+231 77 000 0000`. Other countries' numbers stay as stored (E.164). */
export function formatPhone(e164: string): string {
  const liberianMobile = /^\+231(\d{2})(\d{3})(\d{4})$/.exec(e164);
  if (liberianMobile) {
    const [, a, b, c] = liberianMobile;
    return `+231 ${a} ${b} ${c}`;
  }
  return e164;
}

const BROWSERS: [RegExp, string][] = [
  [/\bEdg(?:e|A|iOS)?\//, 'Edge'],
  [/\bOPR\/|\bOpera\b/, 'Opera'],
  [/\bSamsungBrowser\//, 'Samsung Internet'],
  [/\bUCBrowser\//, 'UC Browser'],
  [/\bFirefox\/|\bFxiOS\//, 'Firefox'],
  [/\bCriOS\/|\bChrome\//, 'Chrome'],
  [/\bVersion\/[\d.]+.*\bSafari\//, 'Safari'],
  [/^curl\//, 'curl'],
];

const SYSTEMS: [RegExp, string][] = [
  [/\bAndroid\b/, 'Android'],
  [/\biPhone\b|\biPad\b|\biPod\b/, 'iOS'],
  [/\bWindows\b/, 'Windows'],
  [/\bCrOS\b/, 'ChromeOS'],
  [/\bMac OS X\b|\bMacintosh\b/, 'macOS'],
  [/\bLinux\b/, 'Linux'],
];

/**
 * "Edge on Windows" from a User-Agent header, for the sessions list. A small parser of our
 * own: good enough to recognise your devices, and no dependency (the popular parser is AGPL).
 */
export function describeUserAgent(userAgent: string | null): string {
  if (!userAgent) return 'Unknown device';
  const browser = BROWSERS.find(([pattern]) => pattern.test(userAgent))?.[1];
  const system = SYSTEMS.find(([pattern]) => pattern.test(userAgent))?.[1];
  if (browser && system) return `${browser} on ${system}`;
  return browser ?? system ?? 'Unknown device';
}

/** `KC` for "Kollie's Cookshop": avatar initials, letters and digits only. */
export function initials(name: string): string {
  const words = name
    .replace(/^Sample:\s*/i, '')
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter(Boolean);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : [words[0]];
  return (
    letters
      .map((word) => word?.[0] ?? '')
      .join('')
      .toUpperCase() || '?'
  );
}
