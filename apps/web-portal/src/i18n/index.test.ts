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

  it('contains zero CJK characters anywhere in English UI messages', () => {
    const cjk = /[\u4e00-\u9fff]/;
    const visit = (node: unknown, path: string): void => {
      if (typeof node === 'string') {
        expect(cjk.test(node), `${path}: ${node}`).toBe(false);
        return;
      }
      if (typeof node === 'function') {
        const out = String(node(0, 1, 'dya', 'Sofle'));
        expect(cjk.test(out), `${path}(): ${out}`).toBe(false);
        return;
      }
      if (node && typeof node === 'object') {
        for (const [k, v] of Object.entries(node)) {
          visit(v, `${path}.${k}`);
        }
      }
    };
    visit(getMessages('en'), 'en');
  });
});
