import { Platform } from 'react-native';
import type { LyricLine } from '../types/musixx';

export const LYRICS_STYLE_OPTIONS = [
  { id: 'apple_focus', name: 'Apple Focus', desc: 'Rozmycie głębi i progresywne podświetlenie słów' },
  { id: 'spotify_clean', name: 'Spotify Clean', desc: 'Czysty, wyraźny tekst bez rozmycia tła' },
  { id: 'neon_aura', name: 'Ambient Glow', desc: 'Delikatna poświata w kolorze akcentu' },
  { id: 'cinematic_center', name: 'Kinowy focus', desc: 'Duży, wyrazisty fokus kinowy na scenie' },
  { id: 'karaoke_bounce', name: 'Karaoke Stage', desc: 'Mocniejsze zaznaczenie aktywnych słów' },
  { id: 'wave_flow', name: 'Wave Flow', desc: 'Płynne przejścia i miękka fala zwrotek' },
] as const;

export const LYRICS_FONT_OPTIONS = [
  { id: 'modern', name: 'Nowoczesna (Inter Clean)' },
  { id: 'geometric', name: 'Apple / Display' },
  { id: 'editorial', name: 'Szeryfowa (Editorial)' },
  { id: 'mono', name: 'Monospace Studio' },
] as const;

export function getLyricsFontFamily(fontId: string | undefined): string | undefined {
  if (fontId === 'editorial') return Platform.OS === 'ios' ? 'Georgia' : 'serif';
  if (fontId === 'mono') return Platform.OS === 'ios' ? 'Menlo' : 'monospace';
  return undefined;
}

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

export function splitLineWords(
  line: LyricLine,
  nextLineTime: number,
  totalDuration: number,
): { text: string; start: number; end: number }[] {
  if (Array.isArray(line.words) && line.words.length > 0) {
    return line.words;
  }
  const tokens = (line.text || '').split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];
  const lineStart = line.time;
  const estimatedEnd =
    nextLineTime > lineStart
      ? Math.min(nextLineTime, lineStart + 6.5)
      : Math.min(totalDuration || lineStart + 4.5, lineStart + 4.5);
  const span = Math.max(0.4, estimatedEnd - lineStart - 0.12);
  const totalWeight = tokens.reduce((acc, t) => acc + Math.max(2, t.length), 0);
  let cursor = lineStart;
  return tokens.map((tok) => {
    const w = Math.max(2, tok.length);
    const dur = (w / totalWeight) * span;
    const item = { text: tok, start: cursor, end: cursor + dur };
    cursor += dur;
    return item;
  });
}
