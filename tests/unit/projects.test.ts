import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { JSDOM } from 'jsdom';

const __dirname = join(fileURLToPath(import.meta.url), '..', '..');

describe('M1 — Contenu statique : Projects Grid', () => {
  let dom: JSDOM;
  let document: Document;

  beforeAll(() => {
    const htmlPath = join(__dirname, '..', 'index.html');
    const html = readFileSync(htmlPath, 'utf-8');
    dom = new JSDOM(html, { url: 'http://localhost', contentType: 'text/html' });
    document = dom.window.document;
  });

  it('T1.3: la section projects existe avec data-projects', () => {
    const section = document.querySelector('[data-projects]');
    expect(section).not.toBeNull();
  });

  it('T1.3: la grille projects a data-projects-grid', () => {
    const grid = document.querySelector('[data-projects-grid]');
    expect(grid).not.toBeNull();
  });

  it('T1.3: la section a un titre et sous-titre', () => {
    const title = document.querySelector('[data-projects] .section-title');
    const subtitle = document.querySelector('[data-projects] .section-subtitle');
    expect(title).not.toBeNull();
    expect(title?.textContent).toBe('Projets');
    expect(subtitle).not.toBeNull();
    expect(subtitle?.textContent).toContain('7 dépôts');
  });
});