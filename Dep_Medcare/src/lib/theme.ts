// Display preferences: mode (system/light/dark) and accent colour.
// Applied as data-theme / data-accent on <html>, which faivra-dashboard.css already styles.
// Stored only in localStorage (never the auth token).

export type ThemeMode = 'system' | 'light' | 'dark';
export type AccentName = 'default' | 'blue' | 'coral' | 'forest' | 'amber';

export const THEME_MODES: { value: ThemeMode; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export const ACCENTS: { value: AccentName; label: string; swatch: string }[] = [
  { value: 'default', label: 'Default', swatch: '#121412' },
  { value: 'blue', label: 'Blue', swatch: '#2563eb' },
  { value: 'coral', label: 'Coral', swatch: '#e4483b' },
  { value: 'forest', label: 'Forest', swatch: '#1f5136' },
  { value: 'amber', label: 'Amber', swatch: '#e8742c' },
];

const KEY = 'medcare.display';
const media = window.matchMedia('(prefers-color-scheme: dark)');

export function loadPrefs(): { mode: ThemeMode; accent: AccentName } {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<{ mode: ThemeMode; accent: AccentName }>;
    return {
      mode: THEME_MODES.some((m) => m.value === saved.mode) ? (saved.mode as ThemeMode) : 'system',
      accent: ACCENTS.some((a) => a.value === saved.accent) ? (saved.accent as AccentName) : 'default',
    };
  } catch {
    return { mode: 'system', accent: 'default' };
  }
}

export function savePrefs(prefs: { mode: ThemeMode; accent: AccentName }) {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* storage blocked: preference still applies for this visit */
  }
}

/** Sets data-theme (always light or dark) and data-accent on <html>. */
export function applyPrefs(prefs: { mode: ThemeMode; accent: AccentName }) {
  const root = document.documentElement;
  const resolved = prefs.mode === 'system' ? (media.matches ? 'dark' : 'light') : prefs.mode;
  root.dataset.theme = resolved;
  if (prefs.accent === 'default') delete root.dataset.accent;
  else root.dataset.accent = prefs.accent;
}

/** Re-apply when the OS switches light/dark while mode is "system". */
export function watchSystemTheme(getPrefs: () => { mode: ThemeMode; accent: AccentName }) {
  media.addEventListener('change', () => applyPrefs(getPrefs()));
}
