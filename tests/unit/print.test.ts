import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { JSDOM } from 'jsdom';

const __dirname = join(fileURLToPath(import.meta.url), '..', '..');

describe('M4 — Recette : Print CSS', () => {
  let dom: JSDOM;
  let document: Document;

  beforeAll(() => {
    const htmlPath = join(__dirname, '..', 'index.html');
    const html = readFileSync(htmlPath, 'utf-8');
    dom = new JSDOM(html, { url: 'http://localhost', contentType: 'text/html' });
    document = dom.window.document;
  });

  it('T4.2: le CSS a un media query @media print', () => {
    const cssPath = join(__dirname, '..', 'css', 'layout.css');
    const cssText = readFileSync(cssPath, 'utf-8');
    expect(cssText).toContain('@media print');
  });

  it('T4.2: le print cache l\'OS overlay et les éléments interactifs', () => {
    const cssPath = join(__dirname, '..', 'css', 'layout.css');
    const cssText = readFileSync(cssPath, 'utf-8');
    expect(cssText).toContain('#os-root');
    expect(cssText).toContain('display: none');
  });

  it('T4.2: le print cache les boutons CTA et le footer OS', () => {
    const cssPath = join(__dirname, '..', 'css', 'layout.css');
    const cssText = readFileSync(cssPath, 'utf-8');
    expect(cssText).toContain('[data-cta');
    expect(cssText).toContain('[data-os-toggle]');
  });

  it('T4.2: le print assure des couleurs lisibles (noir sur blanc)', () => {
    const cssPath = join(__dirname, '..', 'css', 'layout.css');
    const cssText = readFileSync(cssPath, 'utf-8');
    // Vérifier qu'il y a des règles pour forcer les couleurs en impression
    expect(cssText).toContain('color:');
    expect(cssText).toContain('background:');
  });
});