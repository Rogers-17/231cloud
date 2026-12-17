'use client';

import { useTheme } from 'next-themes';
import { useEffect, useRef, useState } from 'react';

/** Foreground/background pairs shown with their live contrast ratio. */
const PAIRS: { fg: string; bg: string; min: number; use: string }[] = [
  { fg: '--foreground', bg: '--background', min: 4.5, use: 'Body text' },
  { fg: '--muted-foreground', bg: '--background', min: 4.5, use: 'Muted text' },
  { fg: '--muted-foreground', bg: '--muted', min: 4.5, use: 'Muted text on muted' },
  { fg: '--primary-foreground', bg: '--primary', min: 4.5, use: 'Primary button' },
  { fg: '--link', bg: '--background', min: 4.5, use: 'Links' },
  { fg: '--destructive', bg: '--background', min: 4.5, use: 'Error text' },
  { fg: '--input', bg: '--background', min: 3, use: 'Field border' },
  { fg: '--ring', bg: '--background', min: 3, use: 'Focus ring' },
];

function luminance(hex: string): number {
  const short = hex.replace('#', '');
  // Built CSS may shorten #ffffff to #fff.
  const value =
    short.length === 3
      ? short
          .split('')
          .map((c) => c + c)
          .join('')
      : short;
  const channels = [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16) / 255);
  const [r = 0, g = 0, b = 0] = channels.map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Reads the tokens where it is rendered, so it shows the app or brand look in use. */
export function ContrastTable() {
  const ref = useRef<HTMLDivElement>(null);
  const { resolvedTheme } = useTheme();
  const [values, setValues] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!ref.current) return;
    const style = getComputedStyle(ref.current);
    const names = new Set(PAIRS.flatMap((p) => [p.fg, p.bg]));
    setValues(
      Object.fromEntries(
        [...names].map((name) => [name, style.getPropertyValue(name).trim()]),
      ),
    );
  }, [resolvedTheme]);

  return (
    <div ref={ref} className="overflow-x-auto rounded-lg border bg-card">
      <table className="w-full text-sm">
        <caption className="sr-only">Colour contrast of the current look</caption>
        <thead className="text-left text-muted-foreground">
          <tr className="border-b">
            <th className="px-4 py-2 font-medium">Use</th>
            <th className="px-4 py-2 font-medium">Sample</th>
            <th className="px-4 py-2 font-medium">Tokens</th>
            <th className="px-4 py-2 font-medium">Ratio</th>
          </tr>
        </thead>
        <tbody>
          {PAIRS.map((pair) => {
            const fg = values[pair.fg];
            const bg = values[pair.bg];
            const r = fg && bg ? ratio(fg, bg) : null;
            return (
              <tr key={pair.use} className="border-b last:border-0">
                <td className="px-4 py-2">{pair.use}</td>
                <td className="px-4 py-2">
                  <span
                    className="inline-flex h-7 items-center rounded-md border px-2 font-medium"
                    style={{ color: `var(${pair.fg})`, background: `var(${pair.bg})` }}
                  >
                    Aa 231
                  </span>
                </td>
                <td className="px-4 py-2 font-mono text-xs text-muted-foreground">
                  {pair.fg} on {pair.bg} ({fg} / {bg})
                </td>
                <td className="px-4 py-2 font-mono">
                  {r ? `${r.toFixed(2)}:1 ${r >= pair.min ? 'pass' : 'FAIL'}` : '…'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
