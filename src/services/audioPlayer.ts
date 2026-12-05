import { createAudioPlayer, setAudioModeAsync, type AudioPlayer, type AudioStatus } from 'expo-audio';
import { cacheAudioStreamToFile } from './youtubeEngine';

export interface PlaybackStatusCallback {
  (status: {
    currentTime: number;
    duration: number;
    playing: boolean;
    isLoaded: boolean;
    isBuffering: boolean;
    didJustFinish: boolean;
    error?: string | null;
  }): void;
}

class MobileAudioEngine {
  private player: AudioPlayer | null = null;
  private modeInitialized = false;
  private statusCb: PlaybackStatusCallback | null = null;
  private sub: { remove(): void } | null = null;
  private finishedSentForSource = false;
  private loadGen = 0;
  private suppressingErrors = false;

  async init(): Promise<void> {
    if (this.modeInitialized) return;
    await setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMix',
      allowsRecording: false,
      shouldRouteThroughEarpiece: false,
    });
    this.modeInitialized = true;
  }

  setStatusListener(cb: PlaybackStatusCallback): void {
    this.statusCb = cb;
  }

  private ensurePlayer(source: { uri: string; headers?: Record<string, string> }): AudioPlayer {
    if (!this.player) {
      this.player = createAudioPlayer(source, {
        updateInterval: 250,
        keepAudioSessionActive: true,
      });
      this.sub = this.player.addListener('playbackStatusUpdate', (s: AudioStatus) => {
        const ended = Boolean(s.didJustFinish);
        if (ended && this.finishedSentForSource) {
          return;
        }
        if (ended) {
          this.finishedSentForSource = true;
        }
        const statusErr = (s as AudioStatus & { error?: string | null }).error;
        this.statusCb?.({
          currentTime: Number(s.currentTime || 0),
          duration: Number(s.duration || 0),
          playing: Boolean(s.playing),
          isLoaded: Boolean(s.isLoaded),
          isBuffering: Boolean(s.isBuffering),
          didJustFinish: ended,
          error: this.suppressingErrors ? null : statusErr || null,
        });
      });
    } else {
      this.player.replace(source);
    }
    return this.player;
  }

  private waitForLoadOrError(gen: number, timeoutMs = 8000): Promise<{ ok: boolean; error?: string }> {
    return new Promise((resolve) => {
      if (!this.player) {
        resolve({ ok: false, error: 'Brak instancji odtwarzacza' });
        return;
      }
      if (this.player.isLoaded || this.player.playing) {
        resolve({ ok: true });
        return;
      }

      let done = false;
      const finish = (res: { ok: boolean; error?: string }) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        tempSub.remove();
        resolve(res);
      };

      const tempSub = this.player.addListener('playbackStatusUpdate', (s: AudioStatus) => {
        if (gen !== this.loadGen) {
          finish({ ok: false, error: 'cancelled' });
          return;
        }
        const statusErr = (s as AudioStatus & { error?: string | null }).error;
        const playbackState = (s as AudioStatus & { playbackState?: string }).playbackState;
        if (statusErr || playbackState === 'failed' || playbackState === 'error') {
          finish({ ok: false, error: statusErr || `playbackState=${playbackState}` });
          return;
        }
        if (s.isLoaded || s.playing) {
          finish({ ok: true });
        }
      });

      const timer = setTimeout(() => {
        if (this.player?.isLoaded || this.player?.playing) {
          finish({ ok: true });
        } else {
          finish({ ok: false, error: 'timeout' });
        }
      }, timeoutMs);
    });
  }

  async loadAndPlay(
    uri: string,
    meta: { query: string; title: string; artist: string; albumTitle?: string; artworkUrl?: string },
    options?: {
      headers?: Record<string, string>;
      fileExt?: 'mp4' | 'm4a' | 'm3u8';
      startPositionSec?: number;
      volume?: number;
      playbackRate?: number;
      paused?: boolean;
    },
  ): Promise<void> {
    await this.init();
    const gen = ++this.loadGen;
    this.finishedSentForSource = false;

    const isRemote = uri.startsWith('http://') || uri.startsWith('https://');
    const hasHeaders = Boolean(options?.headers && Object.keys(options.headers).length > 0);
    const source = isRemote && hasHeaders ? { uri, headers: options!.headers } : { uri };

    this.suppressingErrors = true;
    try {
      let p = this.ensurePlayer(source);

      if (typeof options?.volume === 'number') {
        p.volume = Math.max(0, Math.min(1, options.volume));
      }
      if (typeof options?.playbackRate === 'number' && options.playbackRate > 0 && Math.abs(options.playbackRate - 1) > 0.01) {
        p.setPlaybackRate(options.playbackRate, 'high');
      }

      try {
        p.setActiveForLockScreen(
          true,
          {
            title: meta.title,
            artist: meta.artist,
            albumTitle: meta.albumTitle || 'MusiXX',
            artworkUrl: meta.artworkUrl,
          },
          {
            showSeekForward: true,
            showSeekBackward: true,
            seekForwardIntervalSeconds: 10,
            seekBackwardIntervalSeconds: 10,
          },
        );
      } catch (lockErr) {
        console.warn('[MusiXX Audio] Lock screen setup warning:', lockErr);
      }

      if (!options?.paused) {
        p.play();
      }

      // Wait to confirm native AVPlayer / ExoPlayer loaded remote stream cleanly;
      // for HLS (.m3u8) wait for native player readiness; for progressive streams cache locally if stalled.
      if (isRemote && options?.fileExt === 'm3u8') {
        const hlsCheck = await this.waitForLoadOrError(gen, 9000);
        if (gen !== this.loadGen || hlsCheck.error === 'cancelled') return;
        if (!hlsCheck.ok) {
          throw new Error(`Błąd strumienia HLS (${hlsCheck.error || 'timeout'})`);
        }
      } else if (isRemote) {
        const check = await this.waitForLoadOrError(gen, 8000);
        if (gen !== this.loadGen || check.error === 'cancelled') return;
        if (!check.ok) {
          console.warn(`[MusiXX Audio] Direct stream failed (${check.error}), caching local copy...`);
          const cachedFileUri = await cacheAudioStreamToFile(
            meta.query,
            uri,
            options?.headers || {},
            options?.fileExt || 'mp4',
          );
          if (gen !== this.loadGen) return;
          this.finishedSentForSource = false;
          p = this.ensurePlayer({ uri: cachedFileUri });
          if (typeof options?.volume === 'number') p.volume = Math.max(0, Math.min(1, options.volume));
          if (
            typeof options?.playbackRate === 'number' &&
            options.playbackRate > 0 &&
            Math.abs(options.playbackRate - 1) > 0.01
          ) {
            p.setPlaybackRate(options.playbackRate, 'high');
          }
          try {
            p.setActiveForLockScreen(true, {
              title: meta.title,
              artist: meta.artist,
              albumTitle: meta.albumTitle || 'MusiXX',
              artworkUrl: meta.artworkUrl,
            });
          } catch {
            // ignore
          }
          if (!options?.paused) p.play();

          const localCheck = await this.waitForLoadOrError(gen, 5000);
          if (gen !== this.loadGen || localCheck.error === 'cancelled') return;
          if (!localCheck.ok) {
            throw new Error(`Odtwarzacz zgłosił błąd (${localCheck.error || check.error || 'nieznany'})`);
          }
        }
      }

      if (options?.startPositionSec && options.startPositionSec > 1 && gen === this.loadGen) {
        try {
          await p.seekTo(options.startPositionSec);
        } catch {
          // ignore seek before ready
        }
      }
    } finally {
      if (gen === this.loadGen) {
        this.suppressingErrors = false;
      }
    }
  }

  play(): void {
    this.player?.play();
  }

  pause(): void {
    this.player?.pause();
  }

  async seekTo(seconds: number): Promise<void> {
    if (!this.player) return;
    await this.player.seekTo(Math.max(0, seconds));
  }

  setVolume(vol: number): void {
    if (!this.player) return;
    this.player.volume = Math.max(0, Math.min(1, vol));
  }

  setPlaybackRate(rate: number): void {
    if (!this.player) return;
    this.player.setPlaybackRate(Math.max(0.5, Math.min(2, rate)), 'high');
  }

  getCurrentTime(): number {
    return this.player?.currentTime || 0;
  }

  destroy(): void {
    this.sub?.remove();
    this.sub = null;
    this.player?.clearLockScreenControls();
    this.player?.remove();
    this.player = null;
  }
}

export const mobileAudio = new MobileAudioEngine();
