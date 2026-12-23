import {
  DEFAULT_CUSTOMIZATION,
  DEFAULT_PROGRESS,
  DEFAULT_SETTINGS,
  FUNNY_RANDOM_NAMES,
} from '../shared/constants.ts';
import type { CharacterCustomization, GameSettings, PlayerProgress } from '../shared/types.ts';

const KEYS = {
  sessionId: 'idiotsquad_session_v1',
  name: 'idiotsquad_name_v1',
  customization: 'idiotsquad_custom_v1',
  progress: 'idiotsquad_progress_v1',
  settings: 'idiotsquad_settings_v1',
};

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, val: string): void {
  try {
    window.localStorage.setItem(key, val);
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

export function getOrCreateSessionId(): string {
  const existing = safeGet(KEYS.sessionId);
  if (existing && existing.length >= 8) return existing;
  const created = `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  safeSet(KEYS.sessionId, created);
  return created;
}

export function loadPlayerName(): string {
  const existing = safeGet(KEYS.name);
  if (existing && existing.trim()) return existing.trim().slice(0, 18);
  const picked = FUNNY_RANDOM_NAMES[Math.floor(Math.random() * FUNNY_RANDOM_NAMES.length)];
  safeSet(KEYS.name, picked);
  return picked;
}

export function savePlayerName(name: string): void {
  safeSet(KEYS.name, name.trim().slice(0, 18) || 'Player');
}

export function loadCustomization(): CharacterCustomization {
  try {
    const raw = safeGet(KEYS.customization);
    if (!raw) return { ...DEFAULT_CUSTOMIZATION };
    return { ...DEFAULT_CUSTOMIZATION, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_CUSTOMIZATION };
  }
}

export function saveCustomization(c: CharacterCustomization): void {
  safeSet(KEYS.customization, JSON.stringify(c));
}

export function loadProgress(): PlayerProgress {
  try {
    const raw = safeGet(KEYS.progress);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      coins: typeof parsed.coins === 'number' ? parsed.coins : DEFAULT_PROGRESS.coins,
      wins: typeof parsed.wins === 'number' ? parsed.wins : 0,
      matches: typeof parsed.matches === 'number' ? parsed.matches : 0,
      unlockedItems: Array.isArray(parsed.unlockedItems) ? parsed.unlockedItems : [],
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveProgress(p: PlayerProgress): void {
  safeSet(KEYS.progress, JSON.stringify(p));
}

export function loadSettings(): GameSettings {
  try {
    const raw = safeGet(KEYS.settings);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      mobileLayout: {
        ...DEFAULT_SETTINGS.mobileLayout,
        ...(parsed.mobileLayout || {}),
      },
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s: GameSettings): void {
  safeSet(KEYS.settings, JSON.stringify(s));
}
