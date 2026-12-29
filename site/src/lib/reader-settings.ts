/**
 * The reader's settings for the words of a page. Each is stored under its name, and is `data-<name>` on `<html>`,
 * which base.css maps to tokens. The head script of Base.astro sets the attributes before the page is drawn, and
 * ReaderSettings.astro changes them.
 */
export const SETTINGS = {
  'text-size': ['small', 'standard', 'large', 'larger'],
  'text-width': ['narrow', 'standard', 'full'],
  'line-spacing': ['compact', 'standard', 'roomy'],
  typeface: ['sans', 'serif', 'legible', 'system'],
} as const;

export type SettingName = keyof typeof SETTINGS;

export const DEFAULTS: Record<SettingName, string> = {
  'text-size': 'standard',
  'text-width': 'standard',
  'line-spacing': 'standard',
  typeface: 'sans',
};

/** The stored value when the setting has it as a choice, otherwise the default. */
export function settingOf(name: SettingName, stored: string | null): string {
  const choices: readonly string[] = SETTINGS[name];
  return stored !== null && choices.includes(stored) ? stored : DEFAULTS[name];
}
