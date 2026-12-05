import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { CalendarPlus, KeyRound, Plus, Share2, X } from 'lucide-react-native';
import { getSongQueryStr } from '../lib/format';
import { toColorWithAlpha } from '../lib/color';
import { getMobileAuthRedirectUri } from '../services/supabaseClient';
import { useMusiXXStore } from '../store/useMusiXXStore';
import { TrackCover } from './TrackCover';

export function ActionModals() {
  const accent = useMusiXXStore((s) => s.settings.accent_color || '#E0315B');
  const playlists = useMusiXXStore((s) => s.playlists);
  const currentQuery = useMusiXXStore((s) => s.currentQuery);
  const currentTitle = useMusiXXStore((s) => s.currentTitle);
  const currentArtist = useMusiXXStore((s) => s.currentArtist);
  const currentCover = useMusiXXStore((s) => s.currentCover);
  const lyrics = useMusiXXStore((s) => s.lyrics);

  const saveSongModalQuery = useMusiXXStore((s) => s.saveSongModalQuery);
  const setSaveSongModalQuery = useMusiXXStore((s) => s.setSaveSongModalQuery);
  const addTrackToPlaylist = useMusiXXStore((s) => s.addTrackToPlaylist);

  const createPlaylistOpen = useMusiXXStore((s) => s.createPlaylistOpen);
  const setCreatePlaylistOpen = useMusiXXStore((s) => s.setCreatePlaylistOpen);
  const createPlaylist = useMusiXXStore((s) => s.createPlaylist);

  const importCloudModalOpen = useMusiXXStore((s) => s.importCloudModalOpen);
  const setImportCloudModalOpen = useMusiXXStore((s) => s.setImportCloudModalOpen);
  const importCloudPlaylist = useMusiXXStore((s) => s.importCloudPlaylist);

  const sharePlaylistName = useMusiXXStore((s) => s.sharePlaylistName);
  const setSharePlaylistName = useMusiXXStore((s) => s.setSharePlaylistName);
  const sharePlaylistCloud = useMusiXXStore((s) => s.sharePlaylistCloud);

  const manualAuthModalOpen = useMusiXXStore((s) => s.manualAuthModalOpen);
  const setManualAuthModalOpen = useMusiXXStore((s) => s.setManualAuthModalOpen);
  const loginDiscordManual = useMusiXXStore((s) => s.loginDiscordManual);

  const shareCardOpen = useMusiXXStore((s) => s.shareCardOpen);
  const setShareCardOpen = useMusiXXStore((s) => s.setShareCardOpen);

  const addCountdownOpen = useMusiXXStore((s) => s.addCountdownOpen);
  const setAddCountdownOpen = useMusiXXStore((s) => s.setAddCountdownOpen);
  const addCustomCountdown = useMusiXXStore((s) => s.addCustomCountdown);

  const [newPlName, setNewPlName] = useState('');
  const [cloudCode, setCloudCode] = useState('');
  const [shareDesc, setShareDesc] = useState('');
  const [sharePublic, setSharePublic] = useState(true);
  const [shareCollab, setShareCollab] = useState(false);
  const [manualTokenInput, setManualTokenInput] = useState('');
  const [selectedQuote, setSelectedQuote] = useState('');
  const [cdArtist, setCdArtist] = useState('');
  const [cdTitle, setCdTitle] = useState('');
  const [cdDate, setCdDate] = useState('');

  const lyricLines =
    lyrics.lines && lyrics.lines.length > 0
      ? lyrics.lines.map((l) => l.text).filter(Boolean).slice(0, 20)
      : (lyrics.plain || '').split(/\r?\n/).filter(Boolean).slice(0, 20);
  const activeQuote = selectedQuote || lyricLines[0] || '';
  const redirectHint = getMobileAuthRedirectUri();

  return (
    <>
      {/* Zapisz do playlisty */}
      <Modal visible={Boolean(saveSongModalQuery)} transparent animationType="slide" onRequestClose={() => setSaveSongModalQuery(null)}>
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Dodaj do playlisty</Text>
              <Pressable onPress={() => setSaveSongModalQuery(null)} hitSlop={8}>
                <X size={20} color="#a1a1aa" />
              </Pressable>
            </View>
            <Text style={styles.sheetSub} numberOfLines={1}>{saveSongModalQuery}</Text>

            <ScrollView style={{ maxHeight: 320, marginTop: 12 }}>
              {playlists.map((pl) => {
                const already = pl.songs.some((x) => getSongQueryStr(x).toLowerCase() === (saveSongModalQuery || '').toLowerCase());
                return (
                  <Pressable
                    key={pl.name}
                    onPress={() => {
                      if (saveSongModalQuery) {
                        void addTrackToPlaylist(pl.name, saveSongModalQuery);
                        setSaveSongModalQuery(null);
                      }
                    }}
                    style={styles.plChoice}
                  >
                    <Text style={styles.plChoiceName}>{pl.name}</Text>
                    <Text style={[styles.plChoiceMeta, already && { color: accent }]}>
                      {already ? 'Już dodano' : `${pl.count} utw.`}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Pressable
              onPress={() => {
                setSaveSongModalQuery(null);
                setCreatePlaylistOpen(true);
              }}
              style={[styles.secondaryBtn, { marginTop: 10 }]}
            >
              <Plus size={16} color="#ffffff" />
              <Text style={styles.secondaryBtnText}>Nowa playlista</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Nowa playlista */}
      <Modal visible={createPlaylistOpen} transparent animationType="fade" onRequestClose={() => setCreatePlaylistOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.dialog}>
            <Text style={styles.sheetTitle}>Utwórz playlistę</Text>
            <TextInput
              value={newPlName}
              onChangeText={setNewPlName}
              placeholder="Nazwa playlisty..."
              placeholderTextColor="#71717a"
              style={styles.input}
              autoFocus
            />
            <View style={styles.rowActions}>
              <Pressable onPress={() => setCreatePlaylistOpen(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelText}>Anuluj</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  const ok = await createPlaylist(newPlName);
                  if (ok) {
                    setNewPlName('');
                    setCreatePlaylistOpen(false);
                  }
                }}
                style={[styles.confirmBtn, { backgroundColor: accent }]}
              >
                <Text style={styles.confirmText}>Utwórz</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Importuj playlistę po kodzie */}
      <Modal visible={importCloudModalOpen} transparent animationType="fade" onRequestClose={() => setImportCloudModalOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.dialog}>
            <Text style={styles.sheetTitle}>Importuj z chmury</Text>
            <Text style={styles.sheetSub}>Wklej 8-znakowy kod playlisty z PC lub od znajomego.</Text>
            <TextInput
              value={cloudCode}
              onChangeText={setCloudCode}
              placeholder="np. AB12CD34"
              placeholderTextColor="#71717a"
              autoCapitalize="characters"
              style={styles.input}
            />
            <View style={styles.rowActions}>
              <Pressable onPress={() => setImportCloudModalOpen(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelText}>Anuluj</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  const ok = await importCloudPlaylist(cloudCode);
                  if (ok) {
                    setCloudCode('');
                    setImportCloudModalOpen(false);
                  }
                }}
                style={[styles.confirmBtn, { backgroundColor: accent }]}
              >
                <Text style={styles.confirmText}>Importuj</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Udostępnij playlistę w chmurze */}
      <Modal visible={Boolean(sharePlaylistName)} transparent animationType="fade" onRequestClose={() => setSharePlaylistName(null)}>
        <View style={styles.backdrop}>
          <View style={styles.dialog}>
            <Text style={styles.sheetTitle}>Udostępnij w chmurze</Text>
            <Text style={styles.sheetSub}>{sharePlaylistName}</Text>
            <TextInput
              value={shareDesc}
              onChangeText={setShareDesc}
              placeholder="Krótki opis playlisty (opcjonalnie)..."
              placeholderTextColor="#71717a"
              style={styles.input}
            />
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Widoczna w Społeczności</Text>
              <Switch value={sharePublic} onValueChange={setSharePublic} trackColor={{ true: accent }} />
            </View>
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Playlista wspólna (Collab)</Text>
              <Switch value={shareCollab} onValueChange={setShareCollab} trackColor={{ true: accent }} />
            </View>
            <View style={styles.rowActions}>
              <Pressable onPress={() => setSharePlaylistName(null)} style={styles.cancelBtn}>
                <Text style={styles.cancelText}>Anuluj</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  if (!sharePlaylistName) return;
                  const ok = await sharePlaylistCloud(sharePlaylistName, {
                    isPublic: sharePublic,
                    isCollab: shareCollab,
                    description: shareDesc,
                  });
                  if (ok) {
                    setShareDesc('');
                    setSharePlaylistName(null);
                  }
                }}
                style={[styles.confirmBtn, { backgroundColor: accent }]}
              >
                <Text style={styles.confirmText}>Zapisz</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Awaryjne wklejenie linku / tokenu logowania */}
      <Modal visible={manualAuthModalOpen} transparent animationType="fade" onRequestClose={() => setManualAuthModalOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.dialog}>
            <View style={styles.sheetHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <KeyRound size={18} color={accent} />
                <Text style={styles.sheetTitle}>Połącz konto ręcznie</Text>
              </View>
              <Pressable onPress={() => setManualAuthModalOpen(false)} hitSlop={8}>
                <X size={20} color="#a1a1aa" />
              </Pressable>
            </View>
            <Text style={styles.sheetSub}>
              Redirect URL tej aplikacji: {redirectHint}
              {'\n'}Możesz też wkleić tu pełny link z paska adresu po zalogowaniu Discord lub sam access_token z pliku auth_session.json z PC:
            </Text>
            <TextInput
              value={manualTokenInput}
              onChangeText={setManualTokenInput}
              placeholder="Wklej URL z access_token=... lub sam JWT"
              placeholderTextColor="#71717a"
              multiline
              style={[styles.input, { minHeight: 74, textAlignVertical: 'top' }]}
            />
            <View style={styles.rowActions}>
              <Pressable onPress={() => setManualAuthModalOpen(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelText}>Anuluj</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  const ok = await loginDiscordManual(manualTokenInput);
                  if (ok) setManualTokenInput('');
                }}
                style={[styles.confirmBtn, { backgroundColor: '#5865F2' }]}
              >
                <Text style={styles.confirmText}>Połącz sesję</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Karta Udostępniania (ShareCardModal) */}
      <Modal visible={shareCardOpen} transparent animationType="slide" onRequestClose={() => setShareCardOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Karta utworu</Text>
              <Pressable onPress={() => setShareCardOpen(false)} hitSlop={8}>
                <X size={20} color="#a1a1aa" />
              </Pressable>
            </View>

            <LinearGradient colors={[toColorWithAlpha(accent, 0.45), '#111116']} style={styles.sharePreview}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <TrackCover uri={currentCover} query={currentQuery} size={58} radius={10} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.plChoiceName} numberOfLines={1}>{currentTitle}</Text>
                  <Text style={styles.sheetSub} numberOfLines={1}>{currentArtist}</Text>
                </View>
              </View>
              {activeQuote ? <Text style={styles.quotePreview}>„{activeQuote}”</Text> : null}
              <Text style={[styles.brandFoot, { color: accent }]}>MusiXX Studio</Text>
            </LinearGradient>

            {lyricLines.length > 0 ? (
              <ScrollView style={{ maxHeight: 150, marginTop: 10 }}>
                {lyricLines.map((l, idx) => (
                  <Pressable
                    key={idx}
                    onPress={() => setSelectedQuote(l)}
                    style={[styles.plChoice, activeQuote === l && { borderColor: accent, borderWidth: 1 }]}
                  >
                    <Text style={styles.plChoiceMeta} numberOfLines={1}>{l}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}

            <Pressable
              onPress={() => {
                const msg = activeQuote
                  ? `„${activeQuote}”\n— ${currentArtist} • ${currentTitle} (w MusiXX)`
                  : `Słucham teraz: ${currentArtist} — ${currentTitle} w MusiXX!`;
                void Share.share({ message: msg });
              }}
              style={[styles.confirmBtn, { backgroundColor: accent, marginTop: 12, flexDirection: 'row', justifyContent: 'center', gap: 8 }]}
            >
              <Share2 size={16} color="#ffffff" />
              <Text style={styles.confirmText}>Udostępnij</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Dodaj własne odliczanie premiery */}
      <Modal visible={addCountdownOpen} transparent animationType="fade" onRequestClose={() => setAddCountdownOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.dialog}>
            <View style={styles.sheetHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <CalendarPlus size={18} color={accent} />
                <Text style={styles.sheetTitle}>Nowe odliczanie premiery</Text>
              </View>
              <Pressable onPress={() => setAddCountdownOpen(false)} hitSlop={8}>
                <X size={20} color="#a1a1aa" />
              </Pressable>
            </View>
            <TextInput value={cdArtist} onChangeText={setCdArtist} placeholder="Artysta" placeholderTextColor="#71717a" style={styles.input} />
            <TextInput value={cdTitle} onChangeText={setCdTitle} placeholder="Tytuł albumu / singla" placeholderTextColor="#71717a" style={styles.input} />
            <TextInput value={cdDate} onChangeText={setCdDate} placeholder="Data premiery (RRRR-MM-DD)" placeholderTextColor="#71717a" style={styles.input} />
            <View style={styles.rowActions}>
              <Pressable onPress={() => setAddCountdownOpen(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelText}>Anuluj</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  await addCustomCountdown(cdArtist, cdTitle, cdDate);
                  setCdArtist('');
                  setCdTitle('');
                  setCdDate('');
                  setAddCountdownOpen(false);
                }}
                style={[styles.confirmBtn, { backgroundColor: accent }]}
              >
                <Text style={styles.confirmText}>Dodaj</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'center', padding: 20 },
  sheet: { backgroundColor: '#16161b', borderRadius: 20, padding: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  dialog: { backgroundColor: '#16161b', borderRadius: 20, padding: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sheetTitle: { color: '#ffffff', fontSize: 18, fontWeight: '800' },
  sheetSub: { color: '#a1a1aa', fontSize: 12.5, marginTop: 4, lineHeight: 18 },
  plChoice: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.04)',
    marginBottom: 6,
  },
  plChoiceName: { color: '#ffffff', fontSize: 14.5, fontWeight: '700' },
  plChoiceMeta: { color: '#a1a1aa', fontSize: 12.5, fontWeight: '600' },
  input: {
    marginTop: 10,
    backgroundColor: '#0e0e12',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#ffffff',
    fontSize: 14,
  },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  switchLabel: { color: '#e4e4e7', fontSize: 13.5, fontWeight: '600' },
  rowActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 16 },
  cancelBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.08)' },
  cancelText: { color: '#e4e4e7', fontWeight: '700' },
  confirmBtn: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12, alignItems: 'center' },
  confirmText: { color: '#ffffff', fontWeight: '800' },
  secondaryBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 11, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.09)' },
  secondaryBtnText: { color: '#ffffff', fontWeight: '700' },
  sharePreview: { marginTop: 12, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', gap: 10 },
  quotePreview: { color: '#ffffff', fontSize: 17, fontWeight: '800', fontStyle: 'italic', lineHeight: 24 },
  brandFoot: { fontSize: 11.5, fontWeight: '900', letterSpacing: 1 },
});
