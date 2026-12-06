import type { AppSettings, ListeningStats } from '../types/musixx';

export const APP_VERSION = '3.9.7';

export const SUPABASE_URL = 'https://qexkgpzvgbuoeouapgya.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_o1rz-lQEqWLsVMXmsJsmpQ_eQnVe0J4';
export const DEV_DISCORD_ID = '777896378629095444';

export const VPS_RELAY_URL = 'ws://132.226.192.116:8765';
export const VPS_AUTH_TOKEN = 'mx_live_8f93a1c90e2b4d7f8a12c4e56789abcd';

export const AUTH_REDIRECT_URI = 'musixx://auth/callback';

export const DEFAULT_SETTINGS: AppSettings = {
  quality: '320 kbps',
  offline_quality: '320 kbps',
  crossfade: 0,
  normalize_volume: true,
  playback_rate: 1.0,
  volume: 1.0,
  bg_gradient_start: '#18181b',
  bg_gradient_end: '#09090b',
  accent_color: '#E0315B',
  dynamic_bg: 'Płynny Mesh Apple Music (Fluid Dynamic Canvas)',
  bg_intensity: 72,
  bg_speed: 100,
  panel_opacity: 76,
  bg_vignette: 42,
  bg_idle_enabled: true,
  lyrics_style: 'apple_focus',
  lyrics_font: 'modern',
  lyrics_size: 26,
  lyrics_align: 'left',
  lyrics_blur_inactive: true,
  lyrics_word_sync: true,
  lyrics_clean_stage: true,
  notifications_enabled: true,
  notify_releases: true,
  notify_social: true,
};

export const EMPTY_STATS: ListeningStats = {
  total_minutes: 0,
  total_seconds: 0,
  songs_played: 0,
  favorite_artist: 'Brak',
  unique_artists_count: 0,
  top_artists: [],
  top_songs: [],
  hourly_activity: {},
  yearly_summary: {},
};

export const UI_TOKENS = {
  accent: '#E0315B',
  bgBase: '#000000',
  bgGradStart: '#18181b',
  bgGradEnd: '#09090b',
  bgPanel: '#121212',
  bgCard: '#18181b',
  bgElevated: '#202026',
  bgModal: '#141417',
  borderSubtle: 'rgba(255, 255, 255, 0.08)',
  borderStrong: 'rgba(255, 255, 255, 0.16)',
  textPrimary: '#FFFFFF',
  textSecondary: '#B3B3B3',
  textMuted: '#76767E',
  green: '#10B981',
  amber: '#F59E0B',
  red: '#EF4444',
  discord: '#5865F2',
};

export const QUICK_GENRES = [
  { label: 'Polski Rap', query: 'Polski Rap 2026 hity', color: '#E0315B' },
  { label: 'Pop', query: 'Top Pop hits', color: '#3B82F6' },
  { label: 'Electronic', query: 'Electronic club mix', color: '#8B5CF6' },
  { label: 'Rock', query: 'Best rock songs', color: '#F59E0B' },
  { label: 'Chill / Lo-fi', query: 'Lofi chill beats', color: '#10B981' },
  { label: 'Hip-Hop', query: 'Best hip hop hits', color: '#EC4899' },
];
