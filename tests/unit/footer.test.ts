import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { JSDOM } from 'jsdom';

const __dirname = join(fileURLToPath(import.meta.url), '..', '..');

describe('M1 — Contenu statique : Footer', () => {
  let dom: JSDOM;
  let document: Document;

  beforeAll(() => {
    const htmlPath = join(__dirname, '..', 'index.html');
    const html = readFileSync(htmlPath, 'utf-8');
    dom = new JSDOM(html, { url: 'http://localhost', contentType: 'text/html' });
    document = dom.window.document;
  });

  it('T1.6: le footer existe avec data-footer', () => {
    const footer = document.querySelector('[data-footer]');
    expect(footer).not.toBeNull();
  });

  it('T1.6: le footer contient mailto, lien GitHub, lien CV PDF', () => {
    const emailLink = document.querySelector('[data-footer-email]');
    const githubLink = document.querySelector('[data-footer-github]');
    const cvLink = document.querySelector('[data-footer-cv]');

    expect(emailLink).not.toBeNull();
    expect(emailLink?.getAttribute('href')).toBe('mailto:chelmooz@gmail.com');
    expect(emailLink?.textContent).toContain('chelmooz@gmail.com');

    expect(githubLink).not.toBeNull();
    expect(githubLink?.getAttribute('href')).toBe('https://github.com/chelmooz');
    expect(githubLink?.getAttribute('target')).toBe('_blank');
    expect(githubLink?.getAttribute('rel')).toBe('noopener');

    expect(cvLink).not.toBeNull();
    expect(cvLink?.getAttribute('href')).toBe('assets/CV_Michel_Husson_nov_26.pdf');
    expect(cvLink?.textContent).toContain('CV PDF');
  });

  it('T1.6: le footer a un bouton "Mode OS" et version', () => {
    const osToggle = document.querySelector('[data-os-toggle]');
    const version = document.querySelector('.footer-version');

    expect(osToggle).not.toBeNull();
    expect(osToggle?.textContent).toContain('Mode OS');
    expect(version).not.toBeNull();
    expect(version?.textContent).toContain('chelmooz.os');
  });
});