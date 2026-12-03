import { useState } from 'react';
import { ACCENTS, THEME_MODES, applyPrefs, loadPrefs, savePrefs, type AccentName, type ThemeMode } from '../../lib/theme';

/** Top bar control: pick light/dark/system mode and an accent colour. Saved per browser. */
export function DisplaySwitcher() {
  const [prefs, setPrefs] = useState(loadPrefs);

  function update(next: Partial<{ mode: ThemeMode; accent: AccentName }>) {
    const merged = { ...prefs, ...next };
    setPrefs(merged);
    savePrefs(merged);
    applyPrefs(merged);
  }

  return (
    <div className="display-switcher" role="group" aria-label="Display settings">
      <select
        className="display-switcher__select"
        aria-label="Mode"
        value={prefs.mode}
        onChange={(e) => update({ mode: e.target.value as ThemeMode })}
      >
        {THEME_MODES.map((m) => (
          <option key={m.value} value={m.value}>
            {m.label}
          </option>
        ))}
      </select>
      <div className="display-switcher__swatches" role="radiogroup" aria-label="Accent colour">
        {ACCENTS.map((a) => (
          <button
            key={a.value}
            type="button"
            role="radio"
            aria-checked={prefs.accent === a.value}
            aria-label={a.label}
            title={a.label}
            className="display-switcher__swatch"
            style={{ background: a.swatch }}
            onClick={() => update({ accent: a.value })}
          />
        ))}
      </div>
    </div>
  );
}
