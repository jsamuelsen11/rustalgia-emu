import { describe, expect, it } from 'vitest';
import { DEFAULTS, SETTINGS, settingOf, type SettingName } from './reader-settings';

describe('settingOf', () => {
  it('gives a stored choice that the setting has', () => {
    expect(settingOf('text-size', 'large')).toBe('large');
  });

  it('gives the default for a value that is not a choice, or none', () => {
    expect(settingOf('text-size', 'huge')).toBe('standard');
    expect(settingOf('text-size', null)).toBe('standard');
  });

  it('offers three text widths, of which the growing one is the default', () => {
    expect(SETTINGS['text-width']).toEqual(['narrow', 'medium', 'full']);
    expect(DEFAULTS['text-width']).toBe('full');
    expect(settingOf('text-width', 'medium')).toBe('medium');
  });

  it('takes the text width "standard", which is no longer a choice, for the default', () => {
    expect(settingOf('text-width', 'standard')).toBe('full');
  });

  it('has each default among the choices of its setting', () => {
    for (const name of Object.keys(SETTINGS) as SettingName[]) {
      expect(SETTINGS[name], name).toContain(DEFAULTS[name]);
    }
  });
});
