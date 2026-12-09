import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = join(fileURLToPath(import.meta.url), '..', '..');

describe('M0 — Socle : tokens CSS', () => {
  beforeAll(() => {
    const cssPath = join(__dirname, '..', 'css', 'tokens.css');
    const cssText = readFileSync(cssPath, 'utf-8');
    const style = document.createElement('style');
    style.textContent = cssText;
    document.head.appendChild(style);
  });

  const requiredTokens = [
    '--bg',
    '--surface',
    '--surface-2',
    '--line',
    '--text',
    '--muted',
    '--accent',
    '--ok',
  ] as const;

  for (const token of requiredTokens) {
    it(`T0.2: ${token} est défini dans tokens.css`, () => {
      const rootStyles = getComputedStyle(document.documentElement);
      const value = rootStyles.getPropertyValue(token).trim();
      expect(value).not.toBe('');
    });
  }

  it('T0.2: --accent vaut #7c6cff (violet unique)', () => {
    const rootStyles = getComputedStyle(document.documentElement);
    const value = rootStyles.getPropertyValue('--accent').trim();
    expect(value).toBe('#7c6cff');
  });

  it('T0.2: --ok vaut #4ade80 (vert dispo)', () => {
    const rootStyles = getComputedStyle(document.documentElement);
    const value = rootStyles.getPropertyValue('--ok').trim();
    expect(value).toBe('#4ade80');
  });

  it('T0.2: --bg vaut #0a0c14', () => {
    const rootStyles = getComputedStyle(document.documentElement);
    const value = rootStyles.getPropertyValue('--bg').trim();
    expect(value).toBe('#0a0c14');
  });

  it('T0.2: --text vaut #eef1f8', () => {
    const rootStyles = getComputedStyle(document.documentElement);
    const value = rootStyles.getPropertyValue('--text').trim();
    expect(value).toBe('#eef1f8');
  });

  it('T0.2: --muted vaut #a7aec2 (contraste AA sur --bg)', () => {
    const rootStyles = getComputedStyle(document.documentElement);
    const value = rootStyles.getPropertyValue('--muted').trim();
    expect(value).toBe('#a7aec2');
  });
});