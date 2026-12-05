import 'react-native-url-polyfill/auto';
import * as Crypto from 'expo-crypto';

const g = globalThis as Record<string, unknown>;

if (!g.crypto || typeof (g.crypto as { getRandomValues?: unknown }).getRandomValues !== 'function') {
  g.crypto = {
    getRandomValues: <T extends ArrayBufferView>(arr: T): T => Crypto.getRandomValues(arr as never) as T,
    randomUUID: () => Crypto.randomUUID(),
  };
} else if (typeof (g.crypto as { randomUUID?: unknown }).randomUUID !== 'function') {
  (g.crypto as { randomUUID: () => string }).randomUUID = () => Crypto.randomUUID();
}
