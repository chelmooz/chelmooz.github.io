import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { JSDOM } from 'jsdom';

const __dirname = join(fileURLToPath(import.meta.url), '..', '..');

describe('M2 — Composants & polish : Smooth scroll', () => {
  let dom: JSDOM;
  let document: Document;

  beforeAll(() => {
    const htmlPath = join(__dirname, '..', 'index.html');
    const html = readFileSync(htmlPath, 'utf-8');
    dom = new JSDOM(html, { url: 'http://localhost', contentType: 'text/html' });
    document = dom.window.document;
  });

  it('T2.2: le CTA "Voir les projets" a href="#projects"', () => {
    const cta = document.querySelector('[data-cta="projects"]');
    expect(cta).not.toBeNull();
    expect(cta?.getAttribute('href')).toBe('#projects');
  });

  it('T2.2: le CTA "Télécharger le CV" a href vers le PDF', () => {
    const cta = document.querySelector('[data-cta="cv"]');
    expect(cta).not.toBeNull();
    expect(cta?.getAttribute('href')).toBe('assets/CV_Michel_Husson_nov_26.pdf');
    expect(cta?.hasAttribute('download')).toBe(true);
  });

  it('T2.2: render.js a initSmoothScroll pour les ancres', () => {
    const jsPath = join(__dirname, '..', 'js', 'render.js');
    const jsText = readFileSync(jsPath, 'utf-8');
    expect(jsText).toContain('initSmoothScroll');
    expect(jsText).toContain('scrollIntoView');
    expect(jsText).toContain('behavior: \'smooth\'');
  });
});