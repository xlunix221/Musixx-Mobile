import type { SongEntry } from '../types/musixx';

export function formatTime(sec: number | undefined | null): string {
  const s = Math.max(0, Math.floor(sec || 0));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem < 10 ? '0' : ''}${rem}`;
}

export function formatBytes(bytes: number | undefined | null): string {
  const b = Math.max(0, Number(bytes) || 0);
  if (b < 1024) return `${b} B`;
  const kb = b / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

export function formatTimeAgo(ts: string | number | null | undefined): string {
  if (!ts) return 'przed chwilą';
  const ms = typeof ts === 'number' ? (ts < 1e12 ? ts * 1000 : ts) : new Date(ts).getTime();
  if (Number.isNaN(ms)) return 'przed chwilą';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'przed chwilą';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} min temu`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} godz. temu`;
  const days = Math.floor(hrs / 24);
  return `${days} dn. temu`;
}

export function getSongQueryStr(entry: SongEntry | undefined | null): string {
  if (!entry) return '';
  if (typeof entry === 'string') return entry;
  if (entry.query) return entry.query;
  if (entry.artist && entry.title) return `${entry.artist} - ${entry.title}`;
  return entry.title || entry.artist || '';
}

export function parseTrackDisplay(entry: SongEntry): {
  query: string;
  artist: string;
  title: string;
  duration: number;
  cover?: string;
  addedByName?: string;
  addedByAvatar?: string;
  addedByDid?: string;
} {
  if (typeof entry === 'string') {
    const parts = entry.split(' - ');
    const artist = parts.length > 1 ? parts[0].trim() : 'MusiXX';
    const title = parts.length > 1 ? parts.slice(1).join(' - ').trim() : entry;
    return { query: entry, artist, title, duration: 0 };
  }
  const query = getSongQueryStr(entry);
  const parts = query.split(' - ');
  const artist = entry.artist || (parts.length > 1 ? parts[0].trim() : 'MusiXX');
  const title = entry.title || (parts.length > 1 ? parts.slice(1).join(' - ').trim() : query);
  return {
    query,
    artist,
    title,
    duration: entry.duration || 0,
    cover: entry.cover,
    addedByName: entry.added_by_name,
    addedByAvatar: entry.added_by_avatar,
    addedByDid: entry.added_by_did,
  };
}

export function getSafeFileId(input: string): string {
  const clean = input
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16);
  return `${clean || 'track'}_${hex}`;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}
