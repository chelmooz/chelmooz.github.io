import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { JSDOM } from 'jsdom';

const __dirname = join(fileURLToPath(import.meta.url), '..', '..');

describe('M1 — Contenu statique : Timeline', () => {
  let dom: JSDOM;
  let document: Document;

  beforeAll(() => {
    const htmlPath = join(__dirname, '..', 'index.html');
    const html = readFileSync(htmlPath, 'utf-8');
    dom = new JSDOM(html, { url: 'http://localhost', contentType: 'text/html' });
    document = dom.window.document;
  });

  it('T1.4: la section timeline existe avec data-timeline', () => {
    const section = document.querySelector('[data-timeline]');
    expect(section).not.toBeNull();
  });

  it('T1.4: la liste timeline a data-timeline-list', () => {
    const list = document.querySelector('[data-timeline-list]');
    expect(list).not.toBeNull();
  });

  it('T1.4: la section a un titre et sous-titre', () => {
    const title = document.querySelector('[data-timeline] .section-title');
    const subtitle = document.querySelector('[data-timeline] .section-subtitle');
    expect(title).not.toBeNull();
    expect(title?.textContent).toBe('Parcours');
    expect(subtitle).not.toBeNull();
    expect(subtitle?.textContent).toContain('Expériences');
  });
});