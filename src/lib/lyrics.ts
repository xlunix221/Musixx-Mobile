import type { LyricLine } from '../types/musixx';

export const LYRICS_STYLE_OPTIONS = [
  { id: 'apple_focus', name: 'Apple Focus', desc: 'Rozmycie głębi i wyraźny fokus' },
  { id: 'spotify_clean', name: 'Spotify Clean', desc: 'Czysty, wyraźny tekst' },
  { id: 'neon_aura', name: 'Ambient Glow', desc: 'Poświata w kolorze akcentu' },
  { id: 'cinematic_center', name: 'Kinowy focus', desc: 'Duży wycentrowany tekst' },
  { id: 'karaoke_bounce', name: 'Karaoke Stage', desc: 'Mocne podbicie aktywnej linii' },
  { id: 'wave_flow', name: 'Wave Flow', desc: 'Miękkie przejścia zwrotek' },
] as const;

export function parseLrcLines(lrcText: string): LyricLine[] {
  if (!lrcText) return [];
  const rows = lrcText.split(/\r?\n/);
  const result: LyricLine[] = [];
  const timeRe = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

  for (const row of rows) {
    const timestamps: number[] = [];
    let match: RegExpExecArray | null;
    timeRe.lastIndex = 0;
    while ((match = timeRe.exec(row)) !== null) {
      const mins = Number(match[1]);
      const secs = Number(match[2]);
      const fracRaw = match[3] || '0';
      const frac = fracRaw.length === 3 ? Number(fracRaw) / 1000 : Number(fracRaw) / 100;
      timestamps.push(mins * 60 + secs + frac);
    }
    if (timestamps.length === 0) continue;
    const text = row.replace(timeRe, '').trim();
    if (!text) continue;
    for (const time of timestamps) {
      result.push({ time, text });
    }
  }
  result.sort((a, b) => a.time - b.time);
  return result;
}

export function findActiveLyricIndex(lines: LyricLine[] | undefined, posSec: number, offsetSec = 0): number {
  if (!lines || lines.length === 0) return -1;
  const effPos = posSec + offsetSec + 0.08;
  let lo = 0;
  let hi = lines.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].time <= effPos) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return ans;
}
