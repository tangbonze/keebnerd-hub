import { describe, expect, it } from 'vitest';
import { getMessages, readInitialLocale } from './index';

describe('i18n', () => {
  it('defaults to English when no locale preference is saved', () => {
    window.localStorage.removeItem('keebnerd:locale');
    expect(readInitialLocale()).toBe('en');
    expect(getMessages('en').topBar.connect).toBe('Connect Keyboard');
  });

  it('switches to Chinese when requested', () => {
    window.localStorage.setItem('keebnerd:locale', 'zh');
    expect(readInitialLocale()).toBe('zh');
    expect(getMessages('zh').topBar.connect).toBe('连接键盘');
  });
});
