export interface ThemePreset {
  id: string;
  name: string;
  desc: string;
  accent: string;
  bg1: string;
  bg2: string;
  bgMode: string;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'liquid_noir',
    name: 'MusiXX',
    desc: 'Obsidianowa czerń + rubinowy akcent',
    accent: '#E0315B',
    bg1: '#18181b',
    bg2: '#09090b',
    bgMode: 'Płynny Mesh Apple Music (Fluid Dynamic Canvas)',
  },
  {
    id: 'spotify_dark',
    name: 'Spotify Dark',
    desc: 'Czysta czerń #121212 i klasyczna zieleń',
    accent: '#1ED760',
    bg1: '#141416',
    bg2: '#000000',
    bgMode: 'Płynny Mesh Apple Music (Fluid Dynamic Canvas)',
  },
  {
    id: 'apple_ruby',
    name: 'Apple Studio',
    desc: 'Klasyczna czerwień Apple Music i czysta głębia',
    accent: '#FA243C',
    bg1: '#1b1116',
    bg2: '#09090b',
    bgMode: 'Płynny Mesh Apple Music (Fluid Dynamic Canvas)',
  },
  {
    id: 'midnight_cobalt',
    name: 'Midnight Cobalt',
    desc: 'Lodowy błękit na głębokim granacie',
    accent: '#3B82F6',
    bg1: '#0F172A',
    bg2: '#050814',
    bgMode: 'Płynny Mesh Apple Music (Fluid Dynamic Canvas)',
  },
  {
    id: 'sunset_amber',
    name: 'Sunset Vinyl',
    desc: 'Ciepły analogowy bursztyn i sepia',
    accent: '#F59E0B',
    bg1: '#1F160C',
    bg2: '#0A0705',
    bgMode: 'Pulsujące (Rozmycie + animacja)',
  },
  {
    id: 'emerald_stage',
    name: 'Emerald Studio',
    desc: 'Szmaragdowa sceniczna precyzja',
    accent: '#10B981',
    bg1: '#0D1C17',
    bg2: '#050A08',
    bgMode: 'Płynny Mesh Apple Music (Fluid Dynamic Canvas)',
  },
  {
    id: 'aurora_cyan',
    name: 'Arctic Cyan',
    desc: 'Chłodny cyjan i głębia północnej zorzy',
    accent: '#06B6D4',
    bg1: '#091B24',
    bg2: '#04090D',
    bgMode: 'Płynny Mesh Apple Music (Fluid Dynamic Canvas)',
  },
  {
    id: 'cherry_monolith',
    name: 'OLED Crimson',
    desc: 'Kremazynowy kontrast z głębokim tłem',
    accent: '#F43F5E',
    bg1: '#1C0E14',
    bg2: '#050507',
    bgMode: 'Rozmyta okładka (Dyfuzja)',
  },
  {
    id: 'pure_oled',
    name: 'Pure Monolith',
    desc: 'Czysty czarny OLED i subtelna biel',
    accent: '#E4E4E7',
    bg1: '#141416',
    bg2: '#000000',
    bgMode: 'Wyłączone',
  },
];

export const BG_MODES = [
  {
    value: 'Płynny Mesh Apple Music (Fluid Dynamic Canvas)',
    title: 'Płynny Mesh (Canvas)',
    desc: 'Żywy gradient adaptujący kolory okładki',
  },
  {
    value: 'Pulsujące (Rozmycie + animacja)',
    title: 'Pulsująca Aurora',
    desc: 'Delikatnie oddychająca poświata tła',
  },
  {
    value: 'Rozmyta okładka (Dyfuzja)',
    title: 'Dyfuzja okładki',
    desc: 'Miękkie tło zbudowane z grafiki utworu',
  },
  {
    value: 'Włączone (Rozmyta okładka)',
    title: 'Statyczna aura',
    desc: 'Niskie zużycie baterii, stałe kolory okładki',
  },
  {
    value: 'Wyłączone',
    title: 'Wyłączone (Pure Dark)',
    desc: 'Czysty obsidianowy gradient bez poświaty',
  },
] as const;

export function parseRgbTuple(str: string | undefined): [number, number, number] {
  if (!str) return [224, 49, 91];
  const s = str.trim();
  if (s.startsWith('#')) {
    let h = s.slice(1);
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const num = Number.parseInt(h, 16);
    if (!Number.isNaN(num)) {
      return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
    }
  }
  const m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  return [224, 49, 91];
}

export function toColorWithAlpha(colorStr: string | undefined, alpha: number): string {
  const [r, g, b] = parseRgbTuple(colorStr);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getContrastInk(colorStr: string | undefined): '#050507' | '#ffffff' {
  const [r, g, b] = parseRgbTuple(colorStr);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.56 ? '#050507' : '#ffffff';
}
