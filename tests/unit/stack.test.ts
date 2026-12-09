import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { JSDOM } from 'jsdom';

const __dirname = join(fileURLToPath(import.meta.url), '..', '..');

describe('M1 — Contenu statique : Stack', () => {
  let dom: JSDOM;
  let document: Document;

  beforeAll(() => {
    const htmlPath = join(__dirname, '..', 'index.html');
    const html = readFileSync(htmlPath, 'utf-8');
    dom = new JSDOM(html, { url: 'http://localhost', contentType: 'text/html' });
    document = dom.window.document;
  });

  it('T1.5: la section stack existe avec data-stack', () => {
    const section = document.querySelector('[data-stack]');
    expect(section).not.toBeNull();
  });

  it('T1.5: les groupes stack ont data-stack-groups', () => {
    const groups = document.querySelector('[data-stack-groups]');
    expect(groups).not.toBeNull();
  });

  it('T1.5: la section a un titre et sous-titre', () => {
    const title = document.querySelector('[data-stack] .section-title');
    const subtitle = document.querySelector('[data-stack] .section-subtitle');
    expect(title).not.toBeNull();
    expect(title?.textContent).toBe('Stack technique');
    expect(subtitle).not.toBeNull();
    expect(subtitle?.textContent).toContain('4 groupes');
  });
});