import { VPS_AUTH_TOKEN, VPS_RELAY_URL } from '../constants/config';
import type { AuthSession, FriendNowPlaying, JamMember } from '../types/musixx';

export interface JamRelayHandlers {
  onConnectionChange: (connected: boolean) => void;
  onPresenceSync: (users: { discord_id: string; name: string; avatar: string; now_playing: FriendNowPlaying | null }[]) => void;
  onIncomingInvite: (data: { requester_did: string; requester_name: string; avatar?: string }) => void;
  onInviteSent: (targetHostDid: string) => void;
  onInviteAlreadyPending: (targetHostDid: string) => void;
  onJamAccepted: (data: {
    host_did: string;
    members: JamMember[];
    playback?: { query?: string; title?: string; artist?: string; position?: number; is_playing?: boolean; queue?: string[]; updated_at?: number };
  }) => void;
  onJamRejected: (hostDid: string) => void;
  onJamStateSync: (data: { host_did: string; members: JamMember[]; left_member?: string }) => void;
  onJamSyncPlayback: (data: {
    host_did: string;
    playback: { query?: string; title?: string; artist?: string; position?: number; is_playing?: boolean; queue?: string[]; updated_at?: number };
  }) => void;
  onJamQueueAdd: (data: { query: string; sender_did: string; sender_name: string }) => void;
  onJamEnded: (reason: string) => void;
}

class JamRelayClient {
  private ws: WebSocket | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private session: AuthSession | null = null;
  private handlers: JamRelayHandlers | null = null;
  private shouldConnect = false;
  private isConnected = false;

  configure(handlers: JamRelayHandlers): void {
    this.handlers = handlers;
  }

  connect(session: AuthSession | null): void {
    this.session = session;
    if (!session?.discord_id) {
      this.disconnect();
      return;
    }
    this.shouldConnect = true;
    this.openSocket();
  }

  disconnect(): void {
    this.shouldConnect = false;
    this.clearTimers();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    if (this.isConnected) {
      this.isConnected = false;
      this.handlers?.onConnectionChange(false);
    }
  }

  private clearTimers(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private openSocket(): void {
    if (!this.shouldConnect || !this.session?.discord_id) return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.clearTimers();
    const sock = new WebSocket(VPS_RELAY_URL);
    this.ws = sock;

    sock.onopen = () => {
      if (!this.session?.discord_id) return;
      sock.send(
        JSON.stringify({
          type: 'identify',
          auth_token: VPS_AUTH_TOKEN,
          discord_id: this.session.discord_id,
          name: this.session.username || 'Słuchacz',
          avatar: this.session.avatar_url || '',
        }),
      );
      this.pingTimer = setInterval(() => {
        this.send({ type: 'ping' });
      }, 18000);
    };

    sock.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data || '{}')) as Record<string, unknown>;
        const mType = String(msg.type || '');

        if (mType === 'identified') {
          this.isConnected = true;
          this.handlers?.onConnectionChange(true);
        } else if (mType === 'presence_sync') {
          const users = Array.isArray(msg.users) ? msg.users : [];
          this.handlers?.onPresenceSync(
            users as { discord_id: string; name: string; avatar: string; now_playing: FriendNowPlaying | null }[],
          );
        } else if (mType === 'jam_incoming_request') {
          this.handlers?.onIncomingInvite({
            requester_did: String(msg.requester_did || ''),
            requester_name: String(msg.requester_name || 'Znajomy'),
            avatar: String(msg.avatar || ''),
          });
        } else if (mType === 'jam_invite_sent') {
          this.handlers?.onInviteSent(String(msg.target_host_did || ''));
        } else if (mType === 'jam_invite_already_pending') {
          this.handlers?.onInviteAlreadyPending(String(msg.target_host_did || ''));
        } else if (mType === 'jam_accepted') {
          const sess = (msg.session || {}) as {
            members?: JamMember[];
            playback?: { query?: string; title?: string; artist?: string; position?: number; is_playing?: boolean; queue?: string[]; updated_at?: number };
          };
          this.handlers?.onJamAccepted({
            host_did: String(msg.host_did || ''),
            members: Array.isArray(sess.members) ? sess.members : [],
            playback: sess.playback,
          });
        } else if (mType === 'jam_rejected') {
          this.handlers?.onJamRejected(String(msg.host_did || ''));
        } else if (mType === 'jam_state_sync') {
          const sess = (msg.session || {}) as { members?: JamMember[] };
          this.handlers?.onJamStateSync({
            host_did: String(msg.host_did || ''),
            members: Array.isArray(sess.members) ? sess.members : [],
            left_member: msg.left_member ? String(msg.left_member) : undefined,
          });
        } else if (mType === 'jam_sync_playback') {
          this.handlers?.onJamSyncPlayback({
            host_did: String(msg.host_did || ''),
            playback: (msg.playback || {}) as {
              query?: string;
              title?: string;
              artist?: string;
              position?: number;
              is_playing?: boolean;
              queue?: string[];
              updated_at?: number;
            },
          });
        } else if (mType === 'jam_queue_add') {
          this.handlers?.onJamQueueAdd({
            query: String(msg.query || ''),
            sender_did: String(msg.sender_did || ''),
            sender_name: String(msg.sender_name || 'Znajomy'),
          });
        } else if (mType === 'jam_ended') {
          this.handlers?.onJamEnded(String(msg.reason || 'Sesja Jam została zakończona.'));
        }
      } catch {
        // ignore malformed relay packet
      }
    };

    sock.onerror = () => {
      // handled cleanly by onclose reconnect
    };

    sock.onclose = () => {
      this.clearTimers();
      this.ws = null;
      if (this.isConnected) {
        this.isConnected = false;
        this.handlers?.onConnectionChange(false);
      }
      if (this.shouldConnect && this.session?.discord_id) {
        this.reconnectTimer = setTimeout(() => {
          this.openSocket();
        }, 4000);
      }
    };
  }

  private send(payload: Record<string, unknown>): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    try {
      this.ws.send(JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  sendPresenceUpdate(nowPlaying: {
    query: string;
    title: string;
    artist: string;
    is_playing: boolean;
  }): void {
    this.send({
      type: 'presence_update',
      now_playing: {
        ...nowPlaying,
        timestamp: Math.floor(Date.now() / 1000),
      },
    });
  }

  sendJamInvite(targetHostDid: string): boolean {
    return this.send({
      type: 'jam_invite_send',
      target_host_did: targetHostDid,
      name: this.session?.username || 'Znajomy',
      avatar: this.session?.avatar_url || '',
    });
  }

  respondJamInvite(requesterDid: string, accept: boolean, requesterName?: string, avatar?: string): boolean {
    return this.send({
      type: 'jam_invite_respond',
      requester_did: requesterDid,
      accept,
      requester_name: requesterName,
      avatar,
    });
  }

  broadcastJamPlayback(playback: {
    query: string;
    title: string;
    artist: string;
    position: number;
    is_playing: boolean;
    queue: string[];
  }): void {
    this.send({
      type: 'jam_playback_update',
      playback,
    });
  }

  sendJamQueueAdd(query: string): boolean {
    return this.send({
      type: 'jam_queue_add',
      query,
    });
  }

  leaveJam(): void {
    this.send({ type: 'jam_leave' });
  }
}

export const jamRelay = new JamRelayClient();
