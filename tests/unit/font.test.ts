import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = join(fileURLToPath(import.meta.url), '..', '..');

describe('M0 — Socle : police Inter', () => {
  it('T0.3: Inter est chargée via @font-face dans tokens.css', () => {
    const cssPath = join(__dirname, '..', 'css', 'tokens.css');
    const cssText = readFileSync(cssPath, 'utf-8');
    expect(cssText).toContain('@font-face');
    expect(cssText).toContain('Inter');
    expect(cssText).toContain('font-family');
    expect(cssText).toContain('woff2');
  });
});