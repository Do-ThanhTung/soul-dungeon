export type GameLang = 'vi' | 'en';

export interface LocalizedText {
  en?: string;
  zh?: string;
  vi?: string;
}

const LANG_STORAGE_KEY = 'soul_dungeon_lang';

function detectInitialLang(): GameLang {
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'vi' || saved === 'en') return saved;
    const htmlLang = document?.documentElement?.lang?.toLowerCase() ?? 'vi';
    if (htmlLang.startsWith('en')) return 'en';
  } catch {
    // Ignore storage access errors
  }
  return 'vi';
}

let currentLang: GameLang = detectInitialLang();
const listeners = new Set<(lang: GameLang) => void>();

export function getLang(): GameLang {
  return currentLang;
}

export function setLang(lang: GameLang): void {
  if (currentLang === lang) return;
  currentLang = lang;
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    if (document?.documentElement) {
      document.documentElement.lang = lang;
    }
  } catch {
    // Ignore storage access errors
  }
  for (const fn of listeners) {
    fn(currentLang);
  }
}

export function toggleLang(): GameLang {
  const next: GameLang = currentLang === 'vi' ? 'en' : 'vi';
  setLang(next);
  return next;
}

export function onLangChange(fn: (lang: GameLang) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function loc(
  text: LocalizedText | string | null | undefined,
  lang: GameLang = currentLang,
  fallback = ''
): string {
  if (!text) return fallback;
  if (typeof text === 'string') return text || fallback;
  const trimVi = text.vi?.trim() ?? '';
  const trimEn = text.en?.trim() ?? '';
  const trimZh = text.zh?.trim() ?? '';
  if (lang === 'vi') {
    return trimVi || trimEn || trimZh || fallback;
  }
  return trimEn || trimVi || trimZh || fallback;
}

export function tr(vi: string, en: string, lang: GameLang = currentLang): string {
  return lang === 'vi' ? vi : en;
}
