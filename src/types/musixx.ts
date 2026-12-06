export type MobileTabId = 'home' | 'search' | 'library' | 'social' | 'settings';

export type SubScreen =
  | { kind: 'playlist'; name: string }
  | { kind: 'artist'; name: string }
  | { kind: 'album'; id?: string; title: string; artist: string; cover?: string }
  | { kind: 'history' }
  | { kind: 'replay'; discordId?: string }
  | { kind: 'trash' }
  | { kind: 'settings' }
  | { kind: 'profile'; discordId?: string };

export type LyricsStyleId =
  | 'apple_focus'
  | 'spotify_clean'
  | 'neon_aura'
  | 'cinematic_center'
  | 'karaoke_bounce'
  | 'wave_flow';

export type LyricsFontId = 'modern' | 'geometric' | 'editorial' | 'mono';
export type LyricsAlignId = 'left' | 'center';

export interface AppSettings {
  quality: string;
  offline_quality: string;
  crossfade: number;
  normalize_volume: boolean;
  volume: number;
  playback_rate: number;
  bg_gradient_start: string;
  bg_gradient_end: string;
  accent_color: string;
  dynamic_bg: string;
  bg_intensity: number;
  bg_speed: number;
  panel_opacity: number;
  bg_vignette: number;
  bg_idle_enabled: boolean;
  lyrics_style: LyricsStyleId | string;
  lyrics_font: LyricsFontId | string;
  lyrics_size: number;
  lyrics_align: LyricsAlignId | string;
  lyrics_blur_inactive: boolean;
  lyrics_word_sync: boolean;
  lyrics_clean_stage: boolean;
  notifications_enabled?: boolean;
  notify_releases?: boolean;
  notify_social?: boolean;
}

export interface SongEntryObj {
  query?: string;
  title?: string;
  artist?: string;
  duration?: number;
  source?: string;
  cover?: string;
  added_at?: number;
  added_by_name?: string;
  added_by_avatar?: string;
  added_by_did?: string;
}

export type SongEntry = string | SongEntryObj;

export interface PlaylistCloudMeta {
  cloud_id?: string;
  is_collab?: boolean;
  is_public?: boolean;
  is_pinned?: boolean;
  description?: string;
  owner_discord_id?: string;
  owner_id?: string;
  owner_name?: string;
  owner_avatar?: string;
  owner_is_dev?: boolean;
}

export interface PlaylistItem {
  name: string;
  count: number;
  songs: SongEntry[];
  cover_data?: string | null;
  offline_queries?: string[];
  cloud?: PlaylistCloudMeta;
}

export interface DailyMixItem {
  artist: string;
  title?: string;
  subtitle?: string;
  cover_query?: string;
  cover?: string;
}

export interface SmartPlaylistItem {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  queries: string[];
  cover?: string;
  colors: [string, string];
}

export interface TrashItem {
  id: string;
  type: 'song' | 'playlist';
  song?: SongEntry;
  playlist?: string;
  name?: string;
  songs?: SongEntry[];
  deleted_at: number;
}

export interface LyricWord {
  text: string;
  start: number;
  end: number;
}

export interface LyricLine {
  time: number;
  text: string;
  words?: LyricWord[];
}

export interface LyricsState {
  found: boolean;
  synced: boolean;
  loading?: boolean;
  source?: string;
  query?: string;
  offset?: number;
  plain?: string;
  lines?: LyricLine[];
  translations?: string[];
}

export interface SearchResultItem {
  title: string;
  artist: string;
  query: string;
  duration?: number;
  source?: string;
  album?: string;
  cover?: string;
  videoId?: string;
}

export interface AuthSession {
  access_token: string;
  refresh_token?: string;
  user_id: string;
  discord_id: string;
  username: string;
  avatar_url?: string;
  is_dev?: boolean;
}

export interface AuthState {
  authenticated: boolean;
  user_id?: string;
  discord_id?: string;
  username?: string;
  avatar_url?: string;
  is_dev?: boolean;
}

export interface CommunityPlaylist {
  id: string;
  name: string;
  description?: string;
  cover_data?: string | null;
  owner_name?: string;
  owner_avatar?: string;
  owner_id?: string;
  owner_discord_id?: string;
  owner_is_dev?: boolean;
  owner_is_beta?: boolean;
  is_mine?: boolean;
  is_pinned?: boolean;
  liked_by_me?: boolean;
  likes_count?: number;
  downloads_count?: number;
  songs: SongEntry[];
}

export interface CommunityProfile {
  discord_id: string;
  username: string;
  avatar_url?: string;
  is_dev?: boolean;
  is_beta?: boolean;
  playlists_count?: number;
  total_likes?: number;
}

export interface TopArtistStat {
  artist: string;
  count: number;
  share_pct?: number;
}

export interface TopSongStat {
  query: string;
  title?: string;
  artist?: string;
  count: number;
}

export interface WrappedYearSummary {
  year: number;
  release_date?: string;
  is_wrapped_season?: boolean;
  is_archived?: boolean;
  available?: boolean;
  has_history?: boolean;
  total_seconds?: number;
  total_minutes?: number;
  total_hours?: number;
  songs_played?: number;
  favorite_artist?: string;
  unique_artists?: number;
  unique_artists_count?: number;
  unique_tracks?: number;
  saved_songs_count?: number;
  top_artists?: TopArtistStat[];
  top_songs?: TopSongStat[];
  top_track_queries?: string[];
  top_genres?: { name: string; pct: number }[];
  hourly_24?: number[];
  hourly_activity?: Record<string, number>;
  peak_hour?: number | null;
  night_pct?: number;
  day_pct?: number;
}

export interface ListeningStats {
  total_minutes: number;
  total_seconds: number;
  songs_played: number;
  favorite_artist: string;
  unique_artists_count: number;
  top_artists: TopArtistStat[];
  top_songs: TopSongStat[];
  artists_count?: Record<string, number>;
  songs_count?: Record<string, number>;
  hourly_activity: Record<string, number>;
  yearly_summary?: Record<string, WrappedYearSummary>;
}

export interface UserProfileData {
  ok: boolean;
  error?: string;
  discord_id: string;
  username: string;
  avatar_url?: string;
  is_dev?: boolean;
  is_beta?: boolean;
  playlists_count: number;
  total_likes: number;
  stats: Partial<ListeningStats>;
  playlists: CommunityPlaylist[];
}

export interface FriendNowPlaying {
  title?: string;
  artist?: string;
  query?: string;
  is_playing?: boolean;
  timestamp?: number;
}

export interface FriendItem {
  friendship_id: string;
  discord_id: string;
  username: string;
  avatar_url?: string;
  is_dev?: boolean;
  live_status?: 'listening' | 'online' | 'offline';
  now_playing?: FriendNowPlaying | null;
}

export interface FriendRequestItem {
  friendship_id: string;
  discord_id: string;
  username: string;
  avatar_url?: string;
}

export interface FriendsData {
  friends: FriendItem[];
  incoming: FriendRequestItem[];
  outgoing: FriendRequestItem[];
}

export interface JamMember {
  discord_id?: string;
  name?: string;
  avatar?: string;
  role?: 'host' | 'listener' | string;
  is_ready?: boolean;
}

export interface JamSessionState {
  active: boolean;
  jam_id?: string;
  is_host?: boolean;
  host_did?: string;
  members?: JamMember[];
}

export interface JamIncomingInvite {
  requester_did: string;
  requester_name: string;
  avatar?: string;
}

export interface NotificationItem {
  id: string;
  type?: string;
  title: string;
  message: string;
  avatar?: string;
  read?: boolean;
  timestamp: number;
}

export interface ArtistTrack {
  title: string;
  artist?: string;
  query: string;
  duration?: number;
  album?: string;
  cover?: string;
}

export interface ArtistAlbumSummary {
  id?: string;
  title: string;
  artist?: string;
  cover?: string;
  release_date?: string;
  record_type?: string;
}

export interface RelatedArtistItem {
  name: string;
  nb_fan?: number;
  avatar_url?: string;
}

export interface ArtistProfileData {
  ok: boolean;
  name: string;
  avatar_url?: string;
  fans_count?: number;
  my_plays?: number;
  is_followed?: boolean;
  top_tracks: ArtistTrack[];
  albums: ArtistAlbumSummary[];
  related_artists: RelatedArtistItem[];
}

export interface AlbumProfileData {
  ok: boolean;
  id?: string;
  title: string;
  artist: string;
  cover?: string;
  release_date?: string;
  record_type?: string;
  duration?: number;
  nb_tracks?: number;
  label?: string;
  tracks: ArtistTrack[];
}

export interface UpcomingReleaseItem {
  release_id: string;
  artist: string;
  title: string;
  cover?: string;
  artist_avatar?: string;
  release_date: string;
  release_time?: string;
  release_at?: string;
  release_ts: number;
  record_type: string;
  source?: string;
  presave_url?: string;
  note?: string;
  is_global?: boolean;
  is_custom?: boolean;
  unlocked?: boolean;
  query?: string;
}

export interface OfflineTrackRecord {
  query: string;
  fileUri: string;
  sizeBytes: number;
  coverUrl?: string;
  title: string;
  artist: string;
  duration: number;
  downloadedAt: number;
}

export interface ToastNotice {
  id: string;
  text: string;
  type: 'neutral' | 'accent' | 'warning' | 'error';
}
