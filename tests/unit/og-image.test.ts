import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { JSDOM } from 'jsdom';

const __dirname = join(fileURLToPath(import.meta.url), '..', '..');

describe('M2 — Composants & polish : og-image', () => {
  let dom: JSDOM;
  let document: Document;

  beforeAll(() => {
    const htmlPath = join(__dirname, '..', 'index.html');
    const html = readFileSync(htmlPath, 'utf-8');
    dom = new JSDOM(html, { url: 'http://localhost', contentType: 'text/html' });
    document = dom.window.document;
  });

  it('T2.5: og-image.png existe à la racine', () => {
    const fs = require('fs');
    const path = join(__dirname, '..', 'og-image.png');
    expect(fs.existsSync(path)).toBe(true);
  });

  it('T2.5: les balises og:image pointent vers og-image.png', () => {
    const ogImage = document.querySelector('meta[property="og:image"]');
    expect(ogImage).not.toBeNull();
    expect(ogImage?.getAttribute('content')).toContain('og-image.png');
  });

  it('T2.5: twitter:image pointe vers og-image.png', () => {
    const twitterImage = document.querySelector('meta[name="twitter:image"]');
    expect(twitterImage).not.toBeNull();
    expect(twitterImage?.getAttribute('content')).toContain('og-image.png');
  });
});